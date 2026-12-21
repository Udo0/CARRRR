CREATE OR ALTER FUNCTION dbo.fn_VehicleRevenueForecast
(
    @MonthStart date,
    @AsOfDate date
)
RETURNS TABLE
AS
RETURN
(
    WITH MonthBounds AS
    (
        SELECT
            DATEFROMPARTS(
                YEAR(@MonthStart),
                MONTH(@MonthStart),
                1
            ) AS MonthStart,

            EOMONTH(@MonthStart) AS MonthEnd
    ),
    CalendarBounds AS
    (
        SELECT *,
            DATEADD(day,
                -((DATEDIFF(day, '19000106',
                    MonthStart) % 7 + 7) % 7),
                MonthStart
            ) AS CalendarStart,

            DATEADD(day,
                6 - ((DATEDIFF(day, '19000106',
                    MonthEnd) % 7 + 7) % 7),
                MonthEnd
            ) AS CalendarEnd

        FROM MonthBounds
    ),
    Calendar AS
    (
        SELECT
            a.VehicleID,
            a.DriverID,
            a.AgreementID,
            a.RecordDate,
            a.WeekStart,
            a.ScheduledWorkingDay,
            g.DailyRent,
            r.DailyRecordID,
            r.DayStatus,
            r.RentDue,
            r.AmountPaid,
            r.RentResponsibility,
            b.MonthStart,
            b.MonthEnd

        FROM CalendarBounds b

        CROSS APPLY dbo.fn_DriverAttendance(
            b.CalendarStart,
            b.CalendarEnd
        ) a

        INNER JOIN dbo.RentalAgreements g
            ON g.AgreementID = a.AgreementID

        LEFT JOIN dbo.VehicleDailyRecords r
            ON r.VehicleID = a.VehicleID
            AND r.AgreementID = a.AgreementID
            AND r.RecordDate = a.RecordDate
    ),
    WeeklyRules AS
    (
        SELECT *,
            SUM(
                CASE WHEN ScheduledWorkingDay IS NULL
                     THEN 1 ELSE 0 END
            ) OVER (
                PARTITION BY VehicleID, DriverID, WeekStart
            ) AS FlexibleDays,

            SUM(
                CASE WHEN DayStatus = 'Off Day'
                       OR ScheduledWorkingDay = 0
                     THEN 1 ELSE 0 END
            ) OVER (
                PARTITION BY VehicleID, DriverID, WeekStart
            ) AS ExistingOffDays,

            MAX(
                CASE WHEN ScheduledWorkingDay IS NULL
                          AND DailyRecordID IS NULL
                     THEN RecordDate END
            ) OVER (
                PARTITION BY VehicleID, DriverID, WeekStart
            ) AS ProposedOffDate

        FROM Calendar
    ),
    Forecast AS
    (
        SELECT *,
            CASE
                WHEN DailyRecordID IS NOT NULL THEN
                    CASE
                        WHEN RentResponsibility = 'Company'
                            THEN AmountPaid
                        ELSE RentDue
                    END

                WHEN ScheduledWorkingDay = 0 THEN 0

                WHEN ScheduledWorkingDay IS NULL
                     AND FlexibleDays >= 7
                     AND ExistingOffDays = 0
                     AND RecordDate = ProposedOffDate
                    THEN 0

                ELSE DailyRent
            END AS ExpectedRevenue

        FROM WeeklyRules
        WHERE RecordDate BETWEEN MonthStart AND MonthEnd
    )
    SELECT
        v.VehicleID,
        CONCAT(v.Brand, ' ', v.Model) AS VehicleName,

        COALESCE(SUM(f.ExpectedRevenue), 0)
            AS ExpectedMonthlyRevenue,

        COALESCE(SUM(f.AmountPaid), 0)
            AS ActualCollectedRevenue,

        COALESCE(SUM(
            CASE
                WHEN f.RentResponsibility = 'Driver'
                    THEN f.RentDue - f.AmountPaid
                ELSE 0
            END
        ), 0) AS OutstandingRent,

        COALESCE(SUM(
            CASE
                WHEN f.RecordDate > @AsOfDate
                     AND f.DailyRecordID IS NULL
                    THEN f.ExpectedRevenue
                ELSE 0
            END
        ), 0) AS RemainingExpectedRevenue,

        COALESCE(SUM(
            CASE
                WHEN f.RecordDate <= @AsOfDate
                     AND f.DailyRecordID IS NULL
                    THEN f.ExpectedRevenue
                ELSE 0
            END
        ), 0) AS UnrecordedExpectedRevenue,

        SUM(
            CASE
                WHEN f.RecordDate <= @AsOfDate
                     AND f.DailyRecordID IS NULL
                    THEN 1
                ELSE 0
            END
        ) AS PendingDailyRecords

    FROM dbo.Vehicles v

    LEFT JOIN Forecast f
        ON f.VehicleID = v.VehicleID

    GROUP BY
        v.VehicleID,
        v.Brand,
        v.Model
);

GO

IF DATABASE_PRINCIPAL_ID(N'CarrrAppRole') IS NOT NULL
    GRANT SELECT ON dbo.fn_VehicleRevenueForecast TO CarrrAppRole;
GO
