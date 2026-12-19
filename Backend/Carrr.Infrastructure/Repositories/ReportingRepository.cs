using Carrr.Application.DTOs;
using Carrr.Application.Interfaces;
using Carrr.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Carrr.Infrastructure.Repositories;

public sealed partial class ReportingRepository : IReportingRepository
{
    private readonly CarrrDbContext _context;

    public ReportingRepository(CarrrDbContext context)
    {
        _context = context;
    }

    private static (DateOnly Start, DateOnly End) GetPeriod(
        int year,
        int month)
    {
        if (year < 1900 || year > 9998)
            throw new ArgumentException("Invalid report year.");

        if (month < 1 || month > 12)
            throw new ArgumentException("Invalid report month.");

        var zone = TimeZoneInfo.FindSystemTimeZoneById(
            "Egypt Standard Time");

        var today = DateOnly.FromDateTime(
            TimeZoneInfo.ConvertTimeFromUtc(
                DateTime.UtcNow, zone));

        var start = new DateOnly(year, month, 1);

        if (start > today)
            throw new ArgumentException(
                "Actual reports cannot use a future month.");

        var monthEnd = start.AddMonths(1).AddDays(-1);
        var end = monthEnd < today ? monthEnd : today;

        return (start, end);
    }

    public async Task<FleetFinancialReportDto>
        GetFleetFinancialReportAsync(
            int year,
            int month,
            CancellationToken cancellationToken = default)
    {
        var (start, end) = GetPeriod(year, month);

        var from = start.ToDateTime(TimeOnly.MinValue);
        var through = end.AddDays(1)
            .ToDateTime(TimeOnly.MinValue);

        var openingDate = start.AddDays(-1);

        await using var transaction =
            await _context.Database.BeginTransactionAsync(
                System.Data.IsolationLevel.Snapshot,
                cancellationToken);

        var cashRows = await _context.Database
            .SqlQuery<FleetCashFlowDto>($"""
                WITH Events AS
                (
                    SELECT
                        CAST(AmountPaid AS decimal(28,2))
                            AS RentalCollections,
                        CAST(0 AS decimal(28,2))
                            AS DebtCollections,
                        CAST(0 AS decimal(28,2))
                            AS CompanyRefunds,
                        CAST(0 AS decimal(28,2))
                            AS MaintenancePaid,
                        CAST(0 AS decimal(28,2))
                            AS OtherExpensesPaid
                    FROM dbo.VehicleDailyRecords
                    WHERE RecordDate >= {start}
                      AND RecordDate <= {end}

                    UNION ALL

                    SELECT
                        0,
                        CASE WHEN OperationType = N'DriverSettlement'
                             THEN Amount ELSE 0 END,
                        CASE WHEN OperationType = N'CompanySettlement'
                             THEN Amount ELSE 0 END,
                        0,
                        0
                    FROM dbo.DriverManualTransactions
                    WHERE TransactionDate >= {start}
                      AND TransactionDate <= {end}
                      AND OperationType IN (
                          N'DriverSettlement',
                          N'CompanySettlement'
                      )

                    UNION ALL

                    SELECT
                        0, 0, 0,
                        CASE WHEN e.ExpenseCategory IN (
                            N'Maintenance',
                            N'Oil Change',
                            N'Spare Parts'
                        ) THEN p.Amount ELSE 0 END,
                        CASE WHEN e.ExpenseCategory NOT IN (
                            N'Maintenance',
                            N'Oil Change',
                            N'Spare Parts'
                        ) THEN p.Amount ELSE 0 END
                    FROM dbo.VehicleExpensePayments p
                    JOIN dbo.VehicleExpenses e
                        ON e.ExpenseID = p.ExpenseID
                    WHERE p.PaidByParty = N'Company'
                      AND p.PaymentDateTime >= {from}
                      AND p.PaymentDateTime < {through}
                ),
                Totals AS
                (
                    SELECT
                        CAST(COALESCE(SUM(RentalCollections),0)
                            AS decimal(28,2)) AS RentalCollections,
                        CAST(COALESCE(SUM(DebtCollections),0)
                            AS decimal(28,2)) AS DebtCollections,
                        CAST(COALESCE(SUM(CompanyRefunds),0)
                            AS decimal(28,2)) AS CompanyRefunds,
                        CAST(COALESCE(SUM(MaintenancePaid),0)
                            AS decimal(28,2)) AS MaintenancePaid,
                        CAST(COALESCE(SUM(OtherExpensesPaid),0)
                            AS decimal(28,2)) AS OtherExpensesPaid
                    FROM Events
                )
                SELECT
                    {from} AS MonthStart,
                    RentalCollections,
                    DebtCollections,
                    CompanyRefunds,
                    MaintenancePaid,
                    OtherExpensesPaid,
                    CAST(MaintenancePaid + OtherExpensesPaid
                        AS decimal(28,2)) AS TotalCompanyExpenses,
                    CAST(RentalCollections + DebtCollections
                        AS decimal(28,2)) AS TotalCashInflows,
                    CAST(CompanyRefunds + MaintenancePaid
                        + OtherExpensesPaid AS decimal(28,2))
                        AS TotalCashOutflows,
                    CAST(RentalCollections + DebtCollections
                        - CompanyRefunds - MaintenancePaid
                        - OtherExpensesPaid AS decimal(28,2))
                        AS NetCashFlow
                FROM Totals
                """)
            .ToListAsync(cancellationToken);

        var opening = await _context.Database
            .SqlQuery<HistoricalDebtBalanceDto>($"""
                SELECT DriverID AS DriverId,
                    CAST(HistoricalBalance AS decimal(28,2))
                        AS HistoricalBalance
                FROM dbo.fn_DriverDebtBalanceAsOf({openingDate})
                """)
            .ToListAsync(cancellationToken);

        var closing = await _context.Database
            .SqlQuery<HistoricalDebtBalanceDto>($"""
                SELECT DriverID AS DriverId,
                    CAST(HistoricalBalance AS decimal(28,2))
                        AS HistoricalBalance
                FROM dbo.fn_DriverDebtBalanceAsOf({end})
                """)
            .ToListAsync(cancellationToken);

        await transaction.CommitAsync(cancellationToken);

        return new FleetFinancialReportDto
        {
            Year = year,
            Month = month,
            PeriodStart = start,
            PeriodEnd = end,
            BalanceAsOfDate = end,
            CashFlow = cashRows.Single(),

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

    public async Task<IReadOnlyList<DriverFinancialReportDto>>
        GetDriverFinancialReportsAsync(
            int year,
            int month,
            CancellationToken cancellationToken = default)
    {
        var (start, end) = GetPeriod(year, month);
        var openingDate = start.AddDays(-1);

        await using var transaction =
            await _context.Database.BeginTransactionAsync(
                System.Data.IsolationLevel.Snapshot,
                cancellationToken);

        var reports = await _context.Database
            .SqlQuery<DriverFinancialReportDto>($"""
                WITH Rent AS
                (
                    SELECT
                        DriverID,
                        SUM(RentDue) AS RentDue,
                        SUM(AmountPaid) AS RentCollected,
                        SUM(DriverRentShortfall) AS RentShortfall,
                        SUM(WorkedDay) AS WorkedDays,
                        SUM(OffDay) AS OffDays,
                        SUM(AbsentDay) AS AbsentDays,
                        SUM(MaintenanceDay) AS MaintenanceDays
                    FROM dbo.vw_DailyVehiclePerformance
                    WHERE RecordDate >= {start}
                      AND RecordDate <= {end}
                      AND DriverID IS NOT NULL
                    GROUP BY DriverID
                ),
                Activity AS
                (
                    SELECT
                        DriverID,
                        SUM(CASE
                            WHEN OperationType = N'DriverSettlement'
                            THEN Amount ELSE 0 END)
                            AS DebtCollections,

                        SUM(CASE
                            WHEN OperationType = N'CompanySettlement'
                            THEN Amount ELSE 0 END)
                            AS CompanyRefunds,

                        SUM(CASE
                            WHEN SourceType = N'DailyRentShortfall'
                            THEN CASE
                                WHEN TransactionType =
                                    N'DriverOwesCompany'
                                THEN Amount ELSE -Amount END
                            ELSE 0 END)
                            AS AutomaticRentAdjustments,

                        SUM(CASE
                            WHEN SourceType IS NULL
                             AND (OperationType IS NULL OR
                                  OperationType = N'ManualAdjustment')
                            THEN CASE
                                WHEN TransactionType =
                                    N'DriverOwesCompany'
                                THEN Amount ELSE -Amount END
                            ELSE 0 END)
                            AS ManualAdjustments

                    FROM dbo.DriverManualTransactions
                    WHERE TransactionDate >= {start}
                      AND TransactionDate <= {end}
                    GROUP BY DriverID
                )
                SELECT
                    d.DriverID AS DriverId,
                    d.FullName AS DriverName,
                    {year} AS [Year],
                    {month} AS [Month],

                    CAST(COALESCE(r.RentDue,0)
                        AS decimal(28,2)) AS RentDue,

                    CAST(COALESCE(r.RentCollected,0)
                        AS decimal(28,2)) AS RentCollected,

                    CAST(COALESCE(r.RentShortfall,0)
                        AS decimal(28,2)) AS RentShortfall,

                    COALESCE(r.WorkedDays,0) AS WorkedDays,
                    COALESCE(r.OffDays,0) AS OffDays,
                    COALESCE(r.AbsentDays,0) AS AbsentDays,
                    COALESCE(r.MaintenanceDays,0) AS MaintenanceDays,

                    CAST(COALESCE(o.HistoricalBalance,0)
                        AS decimal(28,2)) AS OpeningDebtBalance,

                    CAST(COALESCE(c.HistoricalBalance,0)
                        AS decimal(28,2)) AS ClosingDebtBalance,

                    CAST(COALESCE(a.DebtCollections,0)
                        AS decimal(28,2)) AS DebtCollections,

                    CAST(COALESCE(a.CompanyRefunds,0)
                        AS decimal(28,2)) AS CompanyRefunds,

                    CAST(COALESCE(a.AutomaticRentAdjustments,0)
                        AS decimal(28,2)) AS AutomaticRentAdjustments,

                    CAST(COALESCE(a.ManualAdjustments,0)
                        AS decimal(28,2)) AS ManualAdjustments

                FROM dbo.Drivers d
                LEFT JOIN Rent r
                    ON r.DriverID = d.DriverID
                LEFT JOIN Activity a
                    ON a.DriverID = d.DriverID
                LEFT JOIN dbo.fn_DriverDebtBalanceAsOf({openingDate}) o
                    ON o.DriverID = d.DriverID
                LEFT JOIN dbo.fn_DriverDebtBalanceAsOf({end}) c
                    ON c.DriverID = d.DriverID
                WHERE d.IsArchived = 0
                   OR r.DriverID IS NOT NULL
                   OR a.DriverID IS NOT NULL
                   OR COALESCE(o.HistoricalBalance,0) <> 0
                   OR COALESCE(c.HistoricalBalance,0) <> 0
                ORDER BY d.FullName, d.DriverID
                """)
            .ToListAsync(cancellationToken);

        await transaction.CommitAsync(cancellationToken);

        return reports;
    }
}
