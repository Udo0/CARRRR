using Carrr.Application.DTOs;
using Microsoft.EntityFrameworkCore;

namespace Carrr.Infrastructure.Repositories;

public sealed partial class ReportingRepository
{
    public async Task<MaintenanceReportDto>
        GetMaintenanceReportAsync(
            int year,
            int month,
            int? vehicleId = null,
            CancellationToken cancellationToken = default)
    {
        var (start, end) = GetPeriod(year, month);

        if (vehicleId.HasValue && vehicleId.Value <= 0)
            throw new ArgumentException("Invalid vehicle ID.");

        var from = start.ToDateTime(TimeOnly.MinValue);

        var through = end.AddDays(1)
            .ToDateTime(TimeOnly.MinValue);

        await using var transaction =
            await _context.Database.BeginTransactionAsync(
                System.Data.IsolationLevel.Snapshot,
                cancellationToken);

        if (vehicleId.HasValue)
        {
            var matches = await _context.Database
                .SqlQuery<int>($"""
                    SELECT COUNT(*) AS [Value]
                    FROM dbo.Vehicles
                    WHERE VehicleID = {vehicleId.Value}
                    """)
                .ToListAsync(cancellationToken);

            if (matches.Single() == 0)
                throw new KeyNotFoundException(
                    "Vehicle not found.");
        }

        var selectedVehicleId = vehicleId ?? 0;

        var expenses = await _context.Database
            .SqlQuery<MaintenanceExpenseReportDto>($"""
                WITH Payments AS
                (
                    SELECT
                        p.ExpenseID,

                        SUM(CASE
                            WHEN p.PaymentDateTime < {from}
                            THEN p.Amount ELSE 0 END)
                            AS PaidBeforePeriod,

                        SUM(CASE
                            WHEN p.PaymentDateTime >= {from}
                            THEN p.Amount ELSE 0 END)
                            AS PaidDuringPeriod,

                        SUM(CASE
                            WHEN p.PaymentDateTime >= {from}
                             AND p.PaidByParty = N'Company'
                            THEN p.Amount ELSE 0 END)
                            AS CompanyPaidDuringPeriod,

                        SUM(CASE
                            WHEN p.PaymentDateTime >= {from}
                             AND p.PaidByParty = N'Driver'
                            THEN p.Amount ELSE 0 END)
                            AS DriverPaidDuringPeriod,

                        SUM(CASE
                            WHEN p.PaymentDateTime >= {from}
                             AND p.PaidByParty = N'Vehicle Owner'
                            THEN p.Amount ELSE 0 END)
                            AS OwnerPaidDuringPeriod,

                        SUM(CASE
                            WHEN p.PaymentDateTime >= {from}
                             AND p.PaidByParty NOT IN (
                                 N'Company',
                                 N'Driver',
                                 N'Vehicle Owner'
                             )
                            THEN p.Amount ELSE 0 END)
                            AS OtherPartyPaidDuringPeriod

                    FROM dbo.VehicleExpensePayments p

                    WHERE p.PaymentDateTime < {through}

                    GROUP BY p.ExpenseID
                )
                SELECT
                    e.ExpenseID AS ExpenseId,
                    e.VehicleID AS VehicleId,

                    CONCAT(v.Brand, N' ', v.Model, N' ',
                        v.VehicleYear) AS VehicleName,

                    e.ExpenseDate,
                    e.ExpenseCategory,
                    e.Description,

                    CAST(e.TotalAmount
                        AS decimal(28,2)) AS TotalAmount,

                    CAST(COALESCE(p.PaidBeforePeriod,0)
                        AS decimal(28,2)) AS PaidBeforePeriod,

                    CAST(COALESCE(p.PaidDuringPeriod,0)
                        AS decimal(28,2)) AS PaidDuringPeriod,

                    CAST(COALESCE(p.CompanyPaidDuringPeriod,0)
                        AS decimal(28,2))
                        AS CompanyPaidDuringPeriod,

                    CAST(COALESCE(p.DriverPaidDuringPeriod,0)
                        AS decimal(28,2))
                        AS DriverPaidDuringPeriod,

                    CAST(COALESCE(p.OwnerPaidDuringPeriod,0)
                        AS decimal(28,2))
                        AS OwnerPaidDuringPeriod,

                    CAST(COALESCE(p.OtherPartyPaidDuringPeriod,0)
                        AS decimal(28,2))
                        AS OtherPartyPaidDuringPeriod

                FROM dbo.VehicleExpenses e

                JOIN dbo.Vehicles v
                    ON v.VehicleID = e.VehicleID

                LEFT JOIN Payments p
                    ON p.ExpenseID = e.ExpenseID

                WHERE e.ExpenseCategory IN (
                    N'Maintenance',
                    N'Oil Change',
                    N'Spare Parts'
                )

                  AND e.ExpenseDate <= {end}

                  AND (
                      {selectedVehicleId} = 0
                      OR e.VehicleID = {selectedVehicleId}
                  )

                  AND (
                      e.ExpenseDate >= {start}
                      OR COALESCE(p.PaidDuringPeriod,0) > 0
                      OR e.TotalAmount >
                          COALESCE(p.PaidBeforePeriod,0)
                          + COALESCE(p.PaidDuringPeriod,0)
                  )

                ORDER BY e.ExpenseDate DESC,
                    e.ExpenseID DESC
                """)
            .ToListAsync(cancellationToken);

        await transaction.CommitAsync(cancellationToken);

        return new MaintenanceReportDto
        {
            Year = year,
            Month = month,
            PeriodStart = start,
            PeriodEnd = end,
            VehicleId = vehicleId,

            NewMaintenanceCosts = expenses
                .Where(x => x.ExpenseDate >= start)
                .Sum(x => x.TotalAmount),

            TotalMaintenancePaid = expenses
                .Sum(x => x.PaidDuringPeriod),

            CompanyMaintenancePaid = expenses
                .Sum(x => x.CompanyPaidDuringPeriod),

            DriverMaintenancePaid = expenses
                .Sum(x => x.DriverPaidDuringPeriod),

            OwnerMaintenancePaid = expenses
                .Sum(x => x.OwnerPaidDuringPeriod),

            OtherPartyMaintenancePaid = expenses
                .Sum(x => x.OtherPartyPaidDuringPeriod),

            OutstandingMaintenanceAsOfPeriodEnd = expenses
                .Sum(x => x.OutstandingAsOfPeriodEnd),

            Expenses = expenses
        };
    }
}
