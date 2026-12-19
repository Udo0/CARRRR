using Carrr.Application.DTOs;
using Carrr.Application.Services;
using Microsoft.EntityFrameworkCore;

namespace Carrr.Infrastructure.Repositories;

public sealed partial class ReportingRepository
{
    private sealed class PeriodDriverRow
    {
        public int DriverId { get; set; }
        public string DriverName { get; set; } = string.Empty;
        public bool IsArchived { get; set; }

        public decimal RentDue { get; set; }
        public decimal RentalCollections { get; set; }
        public decimal DriverRentShortfall { get; set; }

        public decimal OpeningDebtBalance { get; set; }
        public decimal ClosingDebtBalance { get; set; }

        public decimal DebtCollections { get; set; }
        public decimal CompanyRefunds { get; set; }

        public decimal AutomaticRentAdjustments { get; set; }
        public decimal ManualAdjustments { get; set; }

        public int RecordedDays { get; set; }
        public int WorkedDays { get; set; }
        public int OffDays { get; set; }
        public int MaintenanceDays { get; set; }
        public int AbsentDays { get; set; }
        public int NotRecordedDays { get; set; }
    }

    public async Task<DriverPeriodReportingDto>
        GetPeriodDriverReportAsync(
            int driverId,
            string periodType,
            DateOnly referenceDate,
            CancellationToken cancellationToken = default)
    {
        if (driverId <= 0)
        {
            throw new ArgumentException(
                "Driver ID must be positive.",
                nameof(driverId));
        }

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
        var openingDate = start.AddDays(-1);

        await using var transaction =
            await _context.Database.BeginTransactionAsync(
                System.Data.IsolationLevel.Snapshot,
                cancellationToken);

        var rows = await _context.Database
            .SqlQuery<PeriodDriverRow>($"""
                WITH Rent AS
                (
                    SELECT
                        COALESCE(SUM(RentDue),0)
                            AS RentDue,

                        COALESCE(SUM(AmountPaid),0)
                            AS RentalCollections,

                        COALESCE(SUM(DriverRentShortfall),0)
                            AS DriverRentShortfall,

                        COUNT(*) AS RecordedDays,

                        COALESCE(SUM(CAST(WorkedDay AS int)),0)
                            AS WorkedDays,

                        COALESCE(SUM(CAST(OffDay AS int)),0)
                            AS OffDays,

                        COALESCE(SUM(CAST(MaintenanceDay AS int)),0)
                            AS MaintenanceDays,

                        COALESCE(SUM(CAST(AbsentDay AS int)),0)
                            AS AbsentDays

                    FROM dbo.vw_DailyVehiclePerformance

                    WHERE DriverID = {driverId}
                      AND RecordDate BETWEEN {start} AND {end}
                ),
                Activity AS
                (
                    SELECT
                        COALESCE(SUM(CASE
                            WHEN OperationType = N'DriverSettlement'
                            THEN Amount ELSE 0 END),0)
                            AS DebtCollections,

                        COALESCE(SUM(CASE
                            WHEN OperationType = N'CompanySettlement'
                            THEN Amount ELSE 0 END),0)
                            AS CompanyRefunds,

                        COALESCE(SUM(CASE
                            WHEN SourceType = N'DailyRentShortfall'
                            THEN CASE
                                WHEN TransactionType =
                                    N'DriverOwesCompany'
                                THEN Amount
                                ELSE -Amount
                            END
                            ELSE 0 END),0)
                            AS AutomaticRentAdjustments,

                        COALESCE(SUM(CASE
                            WHEN SourceType IS NULL
                             AND (
                                 OperationType IS NULL
                                 OR OperationType = N'ManualAdjustment'
                             )
                            THEN CASE
                                WHEN TransactionType =
                                    N'DriverOwesCompany'
                                THEN Amount
                                ELSE -Amount
                            END
                            ELSE 0 END),0)
                            AS ManualAdjustments

                    FROM dbo.DriverManualTransactions

                    WHERE DriverID = {driverId}
                      AND TransactionDate BETWEEN {start} AND {end}
                ),
                Attendance AS
                (
                    SELECT
                        COALESCE(SUM(CAST(MissingDay AS int)),0)
                            AS NotRecordedDays

                    FROM dbo.fn_DriverAttendance(
                        {start},
                        {end}
                    )

                    WHERE DriverID = {driverId}
                )
                SELECT
                    d.DriverID AS DriverId,
                    d.FullName AS DriverName,
                    d.IsArchived,

                    CAST(r.RentDue
                        AS decimal(28,2)) AS RentDue,

                    CAST(r.RentalCollections
                        AS decimal(28,2)) AS RentalCollections,

                    CAST(r.DriverRentShortfall
                        AS decimal(28,2)) AS DriverRentShortfall,

                    CAST(COALESCE(ob.HistoricalBalance,0)
                        AS decimal(28,2)) AS OpeningDebtBalance,

                    CAST(COALESCE(cb.HistoricalBalance,0)
                        AS decimal(28,2)) AS ClosingDebtBalance,

                    CAST(a.DebtCollections
                        AS decimal(28,2)) AS DebtCollections,

                    CAST(a.CompanyRefunds
                        AS decimal(28,2)) AS CompanyRefunds,

                    CAST(a.AutomaticRentAdjustments
                        AS decimal(28,2)) AS AutomaticRentAdjustments,

                    CAST(a.ManualAdjustments
                        AS decimal(28,2)) AS ManualAdjustments,

                    r.RecordedDays,
                    r.WorkedDays,
                    r.OffDays,
                    r.MaintenanceDays,
                    r.AbsentDays,

                    att.NotRecordedDays

                FROM dbo.Drivers d

                CROSS JOIN Rent r
                CROSS JOIN Activity a
                CROSS JOIN Attendance att

                LEFT JOIN dbo.fn_DriverDebtBalanceAsOf(
                    {openingDate}
                ) ob ON ob.DriverID = d.DriverID

                LEFT JOIN dbo.fn_DriverDebtBalanceAsOf(
                    {end}
                ) cb ON cb.DriverID = d.DriverID

                WHERE d.DriverID = {driverId}
                """)
            .ToListAsync(cancellationToken);

        var row = rows.SingleOrDefault()
            ?? throw new KeyNotFoundException(
                "Driver was not found.");

        var report = new DriverPeriodReportingDto
        {
            DriverId = row.DriverId,
            DriverName = row.DriverName,
            IsArchived = row.IsArchived,

            Period = period,

            RentDue = row.RentDue,
            RentalCollections = row.RentalCollections,
            DriverRentShortfall = row.DriverRentShortfall,

            OpeningDebtBalance = row.OpeningDebtBalance,
            ClosingDebtBalance = row.ClosingDebtBalance,

            DebtCollections = row.DebtCollections,
            CompanyRefunds = row.CompanyRefunds,

            AutomaticRentAdjustments =
                row.AutomaticRentAdjustments,

            ManualAdjustments = row.ManualAdjustments,

            Attendance = new PeriodAttendanceDto
            {
                RecordedDays = row.RecordedDays,
                WorkedDays = row.WorkedDays,
                OffDays = row.OffDays,
                MaintenanceDays = row.MaintenanceDays,
                AbsentDays = row.AbsentDays,
                NotRecordedDays = row.NotRecordedDays
            }
        };

        await transaction.CommitAsync(cancellationToken);

        return report;
    }
}
