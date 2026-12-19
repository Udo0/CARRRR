using Carrr.Application.DTOs;
using Carrr.Application.Services;
using Microsoft.EntityFrameworkCore;

namespace Carrr.Infrastructure.Repositories;

public sealed partial class ReportingRepository
{
    private async Task<PeriodCashFlowDto>
        GetPeriodCashFlowAsync(
            DateOnly start,
            DateOnly end,
            CancellationToken cancellationToken)
    {
        var from = start.ToDateTime(TimeOnly.MinValue);

        var through = end.AddDays(1)
            .ToDateTime(TimeOnly.MinValue);

        var rows = await _context.Database
            .SqlQuery<PeriodCashFlowDto>($"""
                WITH Rent AS
                (
                    SELECT
                        COALESCE(SUM(RentDue),0)
                            AS RentDue,

                        COALESCE(SUM(AmountPaid),0)
                            AS RentalCollections,

                        COALESCE(SUM(
                            CASE
                                WHEN RentResponsibility = N'Driver'
                                THEN RentDue - AmountPaid
                                ELSE 0
                            END
                        ),0) AS DriverRentShortfall

                    FROM dbo.VehicleDailyRecords

                    WHERE RecordDate >= {start}
                      AND RecordDate <= {end}
                ),
                Debt AS
                (
                    SELECT
                        COALESCE(SUM(
                            CASE
                                WHEN OperationType = N'DriverSettlement'
                                THEN Amount ELSE 0
                            END
                        ),0) AS DebtCollections,

                        COALESCE(SUM(
                            CASE
                                WHEN OperationType = N'CompanySettlement'
                                THEN Amount ELSE 0
                            END
                        ),0) AS CompanyRefunds

                    FROM dbo.DriverManualTransactions

                    WHERE TransactionDate >= {start}
                      AND TransactionDate <= {end}
                ),
                Expenses AS
                (
                    SELECT
                        COALESCE(SUM(
                            CASE
                                WHEN e.ExpenseCategory IN (
                                    N'Maintenance',
                                    N'Oil Change',
                                    N'Spare Parts'
                                )
                                THEN p.Amount ELSE 0
                            END
                        ),0) AS MaintenancePaid,

                        COALESCE(SUM(
                            CASE
                                WHEN e.ExpenseCategory NOT IN (
                                    N'Maintenance',
                                    N'Oil Change',
                                    N'Spare Parts'
                                )
                                THEN p.Amount ELSE 0
                            END
                        ),0) AS OtherExpensesPaid

                    FROM dbo.VehicleExpensePayments p

                    JOIN dbo.VehicleExpenses e
                        ON e.ExpenseID = p.ExpenseID

                    WHERE p.PaidByParty = N'Company'
                      AND p.PaymentDateTime >= {from}
                      AND p.PaymentDateTime < {through}
                )
                SELECT
                    CAST(r.RentDue
                        AS decimal(28,2)) AS RentDue,

                    CAST(r.RentalCollections
                        AS decimal(28,2)) AS RentalCollections,

                    CAST(r.DriverRentShortfall
                        AS decimal(28,2)) AS DriverRentShortfall,

                    CAST(d.DebtCollections
                        AS decimal(28,2)) AS DebtCollections,

                    CAST(d.CompanyRefunds
                        AS decimal(28,2)) AS CompanyRefunds,

                    CAST(e.MaintenancePaid
                        AS decimal(28,2)) AS MaintenancePaid,

                    CAST(e.OtherExpensesPaid
                        AS decimal(28,2)) AS OtherExpensesPaid

                FROM Rent r
                CROSS JOIN Debt d
                CROSS JOIN Expenses e
                """)
            .ToListAsync(cancellationToken);

        return rows.Single();
    }

    private async Task<PeriodDebtSummaryDto>
        GetPeriodDebtSummaryAsync(
            DateOnly start,
            DateOnly end,
            CancellationToken cancellationToken)
    {
        var openingDate = start.AddDays(-1);

        var opening = await _context.Database
            .SqlQuery<HistoricalDebtBalanceDto>($"""
                SELECT
                    DriverID AS DriverId,
                    CAST(HistoricalBalance AS decimal(28,2))
                        AS HistoricalBalance

                FROM dbo.fn_DriverDebtBalanceAsOf({openingDate})
                """)
            .ToListAsync(cancellationToken);

        var closing = await _context.Database
            .SqlQuery<HistoricalDebtBalanceDto>($"""
                SELECT
                    DriverID AS DriverId,
                    CAST(HistoricalBalance AS decimal(28,2))
                        AS HistoricalBalance

                FROM dbo.fn_DriverDebtBalanceAsOf({end})
                """)
            .ToListAsync(cancellationToken);

        return new PeriodDebtSummaryDto
        {
            OpeningDriverReceivables = opening
                .Where(x => x.HistoricalBalance > 0)
                .Sum(x => x.HistoricalBalance),

            OpeningCompanyLiabilities = opening
                .Where(x => x.HistoricalBalance < 0)
                .Sum(x => -x.HistoricalBalance),

            ClosingDriverReceivables = closing
                .Where(x => x.HistoricalBalance > 0)
                .Sum(x => x.HistoricalBalance),

            ClosingCompanyLiabilities = closing
                .Where(x => x.HistoricalBalance < 0)
                .Sum(x => -x.HistoricalBalance)
        };
    }

    public async Task<PeriodFleetReportDto>
        GetPeriodFleetReportAsync(
            string periodType,
            DateOnly referenceDate,
            CancellationToken cancellationToken = default)
    {
        var egyptTimeZone =
            TimeZoneInfo.FindSystemTimeZoneById(
                "Egypt Standard Time");

        var today = DateOnly.FromDateTime(
            TimeZoneInfo.ConvertTimeFromUtc(
                DateTime.UtcNow,
                egyptTimeZone));

        var period = ReportingPeriodService.Resolve(
            periodType,
            referenceDate,
            today);

        var start = period.PeriodStart;
        var end = period.PeriodEnd;

        await using var transaction =
            await _context.Database.BeginTransactionAsync(
                System.Data.IsolationLevel.Snapshot,
                cancellationToken);

        var cashFlow = await GetPeriodCashFlowAsync(
            start,
            end,
            cancellationToken);

        var vehicles = await GetPeriodVehiclesAsync(
            start,
            end,
            cancellationToken);

        var debt = await GetPeriodDebtSummaryAsync(
            start,
            end,
            cancellationToken);

        var attendance =
            AggregatePeriodAttendance(vehicles);

        var report = new PeriodFleetReportDto
        {
            Period = period,
            CashFlow = cashFlow,
            Attendance = attendance,
            Debt = debt,
            Vehicles = vehicles
        };

        await transaction.CommitAsync(cancellationToken);

        return report;
    }
}
