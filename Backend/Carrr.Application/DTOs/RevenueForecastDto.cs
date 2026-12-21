namespace Carrr.Application.DTOs;

public sealed class VehicleRevenueForecastDto
{
    public int VehicleId { get; set; }

    public string VehicleName { get; set; } = string.Empty;

    public decimal ExpectedMonthlyRevenue { get; set; }

    public decimal ActualCollectedRevenue { get; set; }

    public decimal OutstandingRent { get; set; }

    public decimal RemainingExpectedRevenue { get; set; }

    public decimal UnrecordedExpectedRevenue { get; set; }

    public int PendingDailyRecords { get; set; }
}

public sealed class RevenueForecastDto
{
    public int Year { get; set; }

    public int Month { get; set; }

    public DateOnly AsOfDate { get; set; }

    public decimal ExpectedMonthlyRevenue { get; set; }

    public decimal ActualCollectedRevenue { get; set; }

    public decimal OutstandingRent { get; set; }

    public decimal RemainingExpectedRevenue { get; set; }

    public decimal UnrecordedExpectedRevenue { get; set; }

    public int PendingDailyRecords { get; set; }

    public IReadOnlyList<VehicleRevenueForecastDto> Vehicles
        { get; set; } = [];
}