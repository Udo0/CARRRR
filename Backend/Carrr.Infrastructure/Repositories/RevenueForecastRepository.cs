using Carrr.Application.DTOs;
using Carrr.Application.Interfaces;
using Carrr.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Carrr.Infrastructure.Repositories;

public sealed class RevenueForecastRepository
    : IRevenueForecastRepository
{
    private readonly CarrrDbContext _context;

    public RevenueForecastRepository(CarrrDbContext context)
    {
        _context = context;
    }

    public async Task<RevenueForecastDto> GetForecastAsync(
        int year,
        int month,
        CancellationToken ct = default)
    {
        var monthStart = new DateOnly(year, month, 1);

        var egyptTime = TimeZoneInfo.ConvertTimeBySystemTimeZoneId(
            DateTimeOffset.UtcNow,
            "Egypt Standard Time");

        var asOfDate = DateOnly.FromDateTime(egyptTime.DateTime);

        var vehicles = await _context.Database
            .SqlQuery<VehicleRevenueForecastDto>($"""
                SELECT
                    VehicleID AS VehicleId,
                    VehicleName,
                    ExpectedMonthlyRevenue,
                    ActualCollectedRevenue,
                    OutstandingRent,
                    RemainingExpectedRevenue,
                    UnrecordedExpectedRevenue,
                    PendingDailyRecords
                FROM dbo.fn_VehicleRevenueForecast(
                    {monthStart},
                    {asOfDate}
                )
                """)
            .OrderBy(v => v.VehicleId)
            .ToListAsync(ct);

        return new RevenueForecastDto
        {
            Year = year,
            Month = month,
            AsOfDate = asOfDate,

            ExpectedMonthlyRevenue =
                vehicles.Sum(v => v.ExpectedMonthlyRevenue),

            ActualCollectedRevenue =
                vehicles.Sum(v => v.ActualCollectedRevenue),

            OutstandingRent =
                vehicles.Sum(v => v.OutstandingRent),

            RemainingExpectedRevenue =
                vehicles.Sum(v => v.RemainingExpectedRevenue),

            UnrecordedExpectedRevenue =
                vehicles.Sum(v => v.UnrecordedExpectedRevenue),

            PendingDailyRecords =
                vehicles.Sum(v => v.PendingDailyRecords),

            Vehicles = vehicles
        };
    }
}