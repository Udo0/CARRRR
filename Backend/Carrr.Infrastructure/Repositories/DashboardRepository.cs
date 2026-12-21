using Carrr.Application.DTOs;
using Carrr.Application.Interfaces;
using Carrr.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Carrr.Infrastructure.Repositories;

public sealed class DashboardRepository
    : IDashboardRepository
{
    private readonly CarrrDbContext _context;

    public DashboardRepository(CarrrDbContext context)
    {
        _context = context;
    }

    public async Task<DashboardDto> GetMonthlyAsync(
        DateOnly monthStart,
        CancellationToken ct = default)
    {
        monthStart = new DateOnly(
            monthStart.Year,
            monthStart.Month,
            1);

        var fleet = await _context.Database
            .SqlQuery<DashboardDto>($"""
                SELECT
                    {monthStart} AS MonthStart,
                    COALESCE(SUM(RentDue), 0) AS RentDue,
                    COALESCE(SUM(AmountPaid), 0) AS AmountPaid,
                    COALESCE(SUM(DriverRentShortfall), 0)
                        AS DriverRentShortfall,
                    COALESCE(SUM(CompanyExpensePaid), 0)
                        AS CompanyExpensePaid,
                    COALESCE(SUM(MaintenancePaid), 0)
                        AS MaintenancePaid,
                    COALESCE(SUM(CompanyMaintenancePaid), 0)
                        AS CompanyMaintenancePaid,

                    CAST(
                        COALESCE(
                            SUM(AmountPaid) * 100.0 /
                            NULLIF(SUM(RentDue), 0), 0
                        ) AS decimal(10,2)
                    ) AS CollectionRate,

                    CAST(0 AS decimal(10,2))
                        AS OutstandingDriverDebt,
                    CAST(0 AS decimal(10,2))
                        AS CompanyOwesDrivers,

                    0 AS DriversWithDebt,
                    0 AS YellowAlerts,
                    0 AS RedAlerts

                FROM dbo.vw_FleetDashboard
                WHERE MonthStart = {monthStart}
                """)
            .SingleAsync(ct);

        var vehicles = await _context.Database
            .SqlQuery<VehicleDashboardDto>($"""
                SELECT
                    v.VehicleID AS VehicleId,
                    CONCAT(v.Brand, ' ', v.Model)
                        AS VehicleName,
                    {monthStart} AS MonthStart,

                    COALESCE(f.RentDue, 0) AS RentDue,
                    COALESCE(f.AmountPaid, 0) AS AmountPaid,
                    COALESCE(f.DriverRentShortfall, 0)
                        AS DriverRentShortfall,
                    COALESCE(f.TotalExpensePaid, 0)
                        AS TotalExpensePaid,
                    COALESCE(f.CompanyExpensePaid, 0)
                        AS CompanyExpensePaid,
                    COALESCE(f.MaintenancePaid, 0)
                        AS MaintenancePaid,
                    COALESCE(f.CompanyMaintenancePaid, 0)
                        AS CompanyMaintenancePaid,
                    COALESCE(f.CollectionRate, 0)
                        AS CollectionRate

                FROM dbo.Vehicles v

                LEFT JOIN dbo.vw_MonthlyVehicleFinancials f
                    ON f.VehicleID = v.VehicleID
                    AND f.MonthStart = {monthStart}
                """)
            .ToListAsync(ct);

        var debts = await _context.Database
            .SqlQuery<DebtSummaryRow>($"""
                SELECT
                    COALESCE(SUM(
                        CASE WHEN ManualBalance > 0
                        THEN ManualBalance ELSE 0 END
                    ), 0) AS OutstandingDriverDebt,

                    COALESCE(SUM(
                        CASE WHEN ManualBalance < 0
                        THEN -ManualBalance ELSE 0 END
                    ), 0) AS CompanyOwesDrivers,

                    COUNT(CASE WHEN ManualBalance > 0
                        THEN 1 END) AS DriversWithDebt,

                    COUNT(CASE WHEN ManualBalance > 0
                        AND ManualBalance <= 1000
                        THEN 1 END) AS YellowAlerts,

                    COUNT(CASE WHEN ManualBalance > 1000
                        THEN 1 END) AS RedAlerts

                FROM dbo.vw_DriverManualBalances
                """)
            .SingleAsync(ct);

        fleet.Vehicles = vehicles;

        fleet.OutstandingDriverDebt =
            debts.OutstandingDriverDebt;

        fleet.CompanyOwesDrivers =
            debts.CompanyOwesDrivers;

        fleet.DriversWithDebt = debts.DriversWithDebt;
        fleet.YellowAlerts = debts.YellowAlerts;
        fleet.RedAlerts = debts.RedAlerts;

        return fleet;
    }
}

public sealed class DebtSummaryRow
{
    public decimal OutstandingDriverDebt { get; set; }
    public decimal CompanyOwesDrivers { get; set; }

    public int DriversWithDebt { get; set; }
    public int YellowAlerts { get; set; }
    public int RedAlerts { get; set; }
}