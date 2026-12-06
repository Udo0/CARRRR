CREATE OR ALTER VIEW dbo.vw_DriverBalances
AS

WITH DriverMovements AS
(
    -- Rent charged to the driver
    SELECT
        DriverID = da.DriverID,
        MovementType = N'Rent Charge',
        Amount = -vdr.RentDue
    FROM dbo.VehicleDailyRecords vdr
    INNER JOIN dbo.DriverAssignments da
        ON vdr.VehicleID = da.VehicleID
    WHERE vdr.RentResponsibility = N'Driver'
      AND vdr.RecordDate >= CAST(da.StartDateTime AS DATE)
      AND (
            da.EndDateTime IS NULL
            OR vdr.RecordDate <= CAST(da.EndDateTime AS DATE)
          )

    UNION ALL

    -- Expenses financially assigned to the driver
    SELECT
        ResponsibleDriverID,
        N'Responsible Expense',
        -Amount
    FROM dbo.VehicleExpenseAllocations
    WHERE ResponsibleParty = N'Driver'
      AND ResponsibleDriverID IS NOT NULL

    UNION ALL

    -- Money paid by the driver to the company
    SELECT
        DriverID,
        N'Payment To Company',
        Amount
    FROM dbo.DriverPayments

    UNION ALL

    -- Expenses paid directly by the driver
    SELECT
        PaidByDriverID,
        N'Expense Paid By Driver',
        Amount
    FROM dbo.VehicleExpensePayments
    WHERE PaidByParty = N'Driver'
      AND PaidByDriverID IS NOT NULL

    UNION ALL

    -- Refunds paid by the company to the driver
    SELECT
        DriverID,
        N'Refund',
        -Amount
    FROM dbo.DriverRefunds
),

DriverTotals AS
(
    SELECT
        DriverID,

        SUM(CASE
            WHEN MovementType IN (N'Rent Charge', N'Responsible Expense')
            THEN -Amount ELSE 0
        END) AS TotalCharges,

        SUM(CASE
            WHEN MovementType = N'Payment To Company'
            THEN Amount ELSE 0
        END) AS PaymentsToCompany,

        SUM(CASE
            WHEN MovementType = N'Expense Paid By Driver'
            THEN Amount ELSE 0
        END) AS ExpensesPaidByDriver,

        SUM(CASE
            WHEN MovementType = N'Refund'
            THEN -Amount ELSE 0
        END) AS RefundsToDriver,

        SUM(Amount) AS NetBalance

    FROM DriverMovements
    GROUP BY DriverID
)

SELECT
    d.DriverID,
    d.FullName,

    COALESCE(t.TotalCharges, 0) AS TotalCharges,
    COALESCE(t.PaymentsToCompany, 0) AS PaymentsToCompany,
    COALESCE(t.ExpensesPaidByDriver, 0) AS ExpensesPaidByDriver,
    COALESCE(t.RefundsToDriver, 0) AS RefundsToDriver,

    COALESCE(t.NetBalance, 0) AS CurrentBalance,

    CASE
        WHEN COALESCE(t.NetBalance, 0) < -1000
            THEN N'Red'
        WHEN COALESCE(t.NetBalance, 0) < 0
            THEN N'Yellow'
        WHEN COALESCE(t.NetBalance, 0) = 0
            THEN N'Green'
        ELSE N'Company Owes Driver'
    END AS BalanceStatus

FROM dbo.Drivers d
LEFT JOIN DriverTotals t
    ON d.DriverID = t.DriverID;
GO