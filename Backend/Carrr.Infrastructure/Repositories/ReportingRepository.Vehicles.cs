using Carrr.Application.DTOs;
using Microsoft.EntityFrameworkCore;

namespace Carrr.Infrastructure.Repositories;

public sealed partial class ReportingRepository
{
    public async Task<IReadOnlyList<VehicleFinancialReportDto>>
        GetVehicleFinancialReportsAsync(
            int year,
            int month,
            CancellationToken cancellationToken = default)
    {
        var (start, end) = GetPeriod(year, month);

        var from = start.ToDateTime(TimeOnly.MinValue);

        var through = end.AddDays(1)
            .ToDateTime(TimeOnly.MinValue);

        await using var transaction =
            await _context.Database.BeginTransactionAsync(
                System.Data.IsolationLevel.Snapshot,
                cancellationToken);

        var reports = await _context.Database
            .SqlQuery<VehicleFinancialReportDto>($"""
                WITH Rent AS
                (
                    SELECT
                        VehicleID,
                        SUM(RentDue) AS RentDue,
                        SUM(AmountPaid) AS RentalCollections,
                        SUM(DriverRentShortfall)
                            AS DriverRentShortfall,

                        COUNT(*) AS RecordedDays,
                        SUM(WorkedDay) AS WorkedDays,
                        SUM(OffDay) AS OffDays,
                        SUM(MaintenanceDay) AS MaintenanceDays,
                        SUM(AbsentDay) AS AbsentDays

                    FROM dbo.vw_DailyVehiclePerformance

                    WHERE RecordDate >= {start}
                      AND RecordDate <= {end}

                    GROUP BY VehicleID
                ),
                Expenses AS
                (
                    SELECT
                        e.VehicleID,

                        SUM(p.Amount) AS TotalExpensePaid,

                        SUM(CASE
                            WHEN p.PaidByParty = N'Company'
                            THEN p.Amount ELSE 0 END)
                            AS CompanyExpensePaid,

                        SUM(CASE
                            WHEN p.PaidByParty = N'Driver'
                            THEN p.Amount ELSE 0 END)
                            AS DriverExpensePaid,

                        SUM(CASE
                            WHEN p.PaidByParty = N'Vehicle Owner'
                            THEN p.Amount ELSE 0 END)
                            AS OwnerExpensePaid,

                        SUM(CASE
                            WHEN p.PaidByParty NOT IN (
                                N'Company',
                                N'Driver',
                                N'Vehicle Owner'
                            )
                            THEN p.Amount ELSE 0 END)
                            AS OtherPartyExpensePaid,

                        SUM(CASE
                            WHEN p.PaidByParty = N'Company'
                             AND e.ExpenseCategory IN (
                                 N'Maintenance',
                                 N'Oil Change',
                                 N'Spare Parts'
                             )
                            THEN p.Amount ELSE 0 END)
                            AS CompanyMaintenancePaid,

                        SUM(CASE
                            WHEN p.PaidByParty = N'Company'
                             AND e.ExpenseCategory NOT IN (
                                 N'Maintenance',
                                 N'Oil Change',
                                 N'Spare Parts'
                             )
                            THEN p.Amount ELSE 0 END)
                            AS CompanyOtherExpensesPaid

                    FROM dbo.VehicleExpensePayments p

                    JOIN dbo.VehicleExpenses e
                        ON e.ExpenseID = p.ExpenseID

                    WHERE p.PaymentDateTime >= {from}
                      AND p.PaymentDateTime < {through}

                    GROUP BY e.VehicleID
                )
                SELECT
                    v.VehicleID AS VehicleId,

                    CONCAT(v.Brand, N' ', v.Model, N' ',
                        v.VehicleYear) AS VehicleName,

                    v.IsArchived,

                    {year} AS [Year],
                    {month} AS [Month],
                    {start} AS PeriodStart,
                    {end} AS PeriodEnd,

                    CAST(COALESCE(r.RentDue,0)
                        AS decimal(28,2)) AS RentDue,

                    CAST(COALESCE(r.RentalCollections,0)
                        AS decimal(28,2)) AS RentalCollections,

                    CAST(COALESCE(r.DriverRentShortfall,0)
                        AS decimal(28,2)) AS DriverRentShortfall,

                    CAST(COALESCE(e.TotalExpensePaid,0)
                        AS decimal(28,2)) AS TotalExpensePaid,

                    CAST(COALESCE(e.CompanyExpensePaid,0)
                        AS decimal(28,2)) AS CompanyExpensePaid,

                    CAST(COALESCE(e.DriverExpensePaid,0)
                        AS decimal(28,2)) AS DriverExpensePaid,

                    CAST(COALESCE(e.OwnerExpensePaid,0)
                        AS decimal(28,2)) AS OwnerExpensePaid,

                    CAST(COALESCE(e.OtherPartyExpensePaid,0)
                        AS decimal(28,2)) AS OtherPartyExpensePaid,

                    CAST(COALESCE(e.CompanyMaintenancePaid,0)
                        AS decimal(28,2)) AS CompanyMaintenancePaid,

                    CAST(COALESCE(e.CompanyOtherExpensesPaid,0)
                        AS decimal(28,2)) AS CompanyOtherExpensesPaid,

                    COALESCE(r.RecordedDays,0) AS RecordedDays,
                    COALESCE(r.WorkedDays,0) AS WorkedDays,
                    COALESCE(r.OffDays,0) AS OffDays,
                    COALESCE(r.MaintenanceDays,0) AS MaintenanceDays,
                    COALESCE(r.AbsentDays,0) AS AbsentDays

                FROM dbo.Vehicles v

                LEFT JOIN Rent r
                    ON r.VehicleID = v.VehicleID

                LEFT JOIN Expenses e
                    ON e.VehicleID = v.VehicleID

                WHERE v.IsArchived = 0
                   OR r.VehicleID IS NOT NULL
                   OR e.VehicleID IS NOT NULL

                ORDER BY v.Brand, v.Model,
                    v.VehicleYear, v.VehicleID
                """)
            .ToListAsync(cancellationToken);

        await transaction.CommitAsync(cancellationToken);

        return reports;
    }
}
