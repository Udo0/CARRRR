using Carrr.Application.DTOs;
using Microsoft.EntityFrameworkCore;

namespace Carrr.Infrastructure.Repositories;

public sealed partial class ReportingRepository
{
    private sealed class PeriodVehicleRow
    {
        public int VehicleId { get; set; }
        public string VehicleName { get; set; } = string.Empty;
        public bool IsArchived { get; set; }

        public decimal RentDue { get; set; }
        public decimal RentalCollections { get; set; }
        public decimal DriverRentShortfall { get; set; }

        public decimal MaintenancePaid { get; set; }
        public decimal OtherExpensesPaid { get; set; }

        public int RecordedDays { get; set; }
        public int WorkedDays { get; set; }
        public int OffDays { get; set; }
        public int MaintenanceDays { get; set; }
        public int AbsentDays { get; set; }
        public int NotRecordedDays { get; set; }
    }

    private async Task<List<PeriodVehicleReportDto>>
        GetPeriodVehiclesAsync(
            DateOnly start,
            DateOnly end,
            CancellationToken cancellationToken)
    {
        var from = start.ToDateTime(TimeOnly.MinValue);

        var through = end.AddDays(1)
            .ToDateTime(TimeOnly.MinValue);

        var rows = await _context.Database
            .SqlQuery<PeriodVehicleRow>($"""
                WITH Rent AS
                (
                    SELECT
                        VehicleID,

                        SUM(RentDue) AS RentDue,
                        SUM(AmountPaid) AS RentalCollections,

                        SUM(CASE
                            WHEN RentResponsibility = N'Driver'
                            THEN RentDue - AmountPaid
                            ELSE 0 END)
                            AS DriverRentShortfall,

                        COUNT(*) AS RecordedDays,

                        COUNT(CASE
                            WHEN DayStatus = N'Working Day'
                            THEN 1 END) AS WorkedDays,

                        COUNT(CASE
                            WHEN DayStatus = N'Off Day'
                            THEN 1 END) AS OffDays,

                        COUNT(CASE
                            WHEN DayStatus = N'Maintenance Day'
                            THEN 1 END) AS MaintenanceDays,

                        COUNT(CASE
                            WHEN DayStatus = N'Absent'
                            THEN 1 END) AS AbsentDays

                    FROM dbo.VehicleDailyRecords

                    WHERE RecordDate >= {start}
                      AND RecordDate <= {end}

                    GROUP BY VehicleID
                ),
                Expenses AS
                (
                    SELECT
                        e.VehicleID,

                        SUM(CASE
                            WHEN e.ExpenseCategory IN (
                                N'Maintenance',
                                N'Oil Change',
                                N'Spare Parts'
                            )
                            THEN p.Amount ELSE 0 END)
                            AS MaintenancePaid,

                        SUM(CASE
                            WHEN e.ExpenseCategory NOT IN (
                                N'Maintenance',
                                N'Oil Change',
                                N'Spare Parts'
                            )
                            THEN p.Amount ELSE 0 END)
                            AS OtherExpensesPaid

                    FROM dbo.VehicleExpensePayments p

                    JOIN dbo.VehicleExpenses e
                        ON e.ExpenseID = p.ExpenseID

                    WHERE p.PaidByParty = N'Company'
                      AND p.PaymentDateTime >= {from}
                      AND p.PaymentDateTime < {through}

                    GROUP BY e.VehicleID
                ),
                Attendance AS
                (
                    SELECT
                        VehicleID,

                        SUM(CAST(MissingDay AS int))
                            AS NotRecordedDays

                    FROM dbo.fn_DriverAttendance(
                        {start},
                        {end}
                    )

                    GROUP BY VehicleID
                )
                SELECT
                    v.VehicleID AS VehicleId,

                    CONCAT(v.Brand, N' ', v.Model, N' ',
                        v.VehicleYear) AS VehicleName,

                    v.IsArchived,

                    CAST(COALESCE(r.RentDue,0)
                        AS decimal(28,2)) AS RentDue,

                    CAST(COALESCE(r.RentalCollections,0)
                        AS decimal(28,2)) AS RentalCollections,

                    CAST(COALESCE(r.DriverRentShortfall,0)
                        AS decimal(28,2)) AS DriverRentShortfall,

                    CAST(COALESCE(e.MaintenancePaid,0)
                        AS decimal(28,2)) AS MaintenancePaid,

                    CAST(COALESCE(e.OtherExpensesPaid,0)
                        AS decimal(28,2)) AS OtherExpensesPaid,

                    COALESCE(r.RecordedDays,0) AS RecordedDays,
                    COALESCE(r.WorkedDays,0) AS WorkedDays,
                    COALESCE(r.OffDays,0) AS OffDays,
                    COALESCE(r.MaintenanceDays,0)
                        AS MaintenanceDays,
                    COALESCE(r.AbsentDays,0) AS AbsentDays,

                    COALESCE(a.NotRecordedDays,0)
                        AS NotRecordedDays

                FROM dbo.Vehicles v

                LEFT JOIN Rent r
                    ON r.VehicleID = v.VehicleID

                LEFT JOIN Expenses e
                    ON e.VehicleID = v.VehicleID

                LEFT JOIN Attendance a
                    ON a.VehicleID = v.VehicleID

                WHERE v.IsArchived = 0
                   OR r.VehicleID IS NOT NULL
                   OR e.VehicleID IS NOT NULL
                   OR a.VehicleID IS NOT NULL

                ORDER BY
                    v.Brand,
                    v.Model,
                    v.VehicleYear,
                    v.VehicleID
                """)
            .ToListAsync(cancellationToken);

        return rows.Select(x => new PeriodVehicleReportDto
        {
            VehicleId = x.VehicleId,
            VehicleName = x.VehicleName,
            IsArchived = x.IsArchived,

            RentDue = x.RentDue,
            RentalCollections = x.RentalCollections,
            DriverRentShortfall = x.DriverRentShortfall,

            MaintenancePaid = x.MaintenancePaid,
            OtherExpensesPaid = x.OtherExpensesPaid,

            Attendance = new PeriodAttendanceDto
            {
                RecordedDays = x.RecordedDays,
                WorkedDays = x.WorkedDays,
                OffDays = x.OffDays,
                MaintenanceDays = x.MaintenanceDays,
                AbsentDays = x.AbsentDays,
                NotRecordedDays = x.NotRecordedDays
            }
        }).ToList();
    }

    private static PeriodAttendanceDto
        AggregatePeriodAttendance(
            IEnumerable<PeriodVehicleReportDto> vehicles)
    {
        return new PeriodAttendanceDto
        {
            RecordedDays = vehicles
                .Sum(x => x.Attendance.RecordedDays),

            WorkedDays = vehicles
                .Sum(x => x.Attendance.WorkedDays),

            OffDays = vehicles
                .Sum(x => x.Attendance.OffDays),

            MaintenanceDays = vehicles
                .Sum(x => x.Attendance.MaintenanceDays),

            AbsentDays = vehicles
                .Sum(x => x.Attendance.AbsentDays),

            NotRecordedDays = vehicles
                .Sum(x => x.Attendance.NotRecordedDays)
        };
    }
}
