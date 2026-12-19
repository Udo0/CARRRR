namespace Carrr.Application.DTOs;

public sealed class DriverPeriodReportingDto
{
    public int DriverId { get; set; }

    public string DriverName { get; set; } = string.Empty;

    public bool IsArchived { get; set; }

    public ReportingPeriodDto Period { get; set; } = new();

    public PeriodAttendanceDto Attendance { get; set; } = new();

    public decimal RentDue { get; set; }

    public decimal RentalCollections { get; set; }

    public decimal DriverRentShortfall { get; set; }

    public decimal OpeningDebtBalance { get; set; }

    public decimal ClosingDebtBalance { get; set; }

    public decimal DebtCollections { get; set; }

    public decimal CompanyRefunds { get; set; }

    public decimal AutomaticRentAdjustments { get; set; }

    public decimal ManualAdjustments { get; set; }

    public decimal NetDebtMovement =>
        ClosingDebtBalance - OpeningDebtBalance;

    public decimal? CollectionRate =>
        RentDue > 0
            ? Math.Round(RentalCollections / RentDue * 100m, 2)
            : null;
}
