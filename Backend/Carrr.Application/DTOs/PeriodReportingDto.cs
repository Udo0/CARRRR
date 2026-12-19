namespace Carrr.Application.DTOs;

public sealed class ReportingPeriodDto
{
    public string PeriodType { get; set; } = string.Empty;

    public DateOnly PeriodStart { get; set; }
    public DateOnly PeriodEnd { get; set; }
    public DateOnly ScheduledPeriodEnd { get; set; }

    public bool IsPartialPeriod =>
        PeriodEnd < ScheduledPeriodEnd;

    public int CalendarDays =>
        PeriodEnd.DayNumber - PeriodStart.DayNumber + 1;
}

public sealed class PeriodCashFlowDto
{
    public decimal RentDue { get; set; }
    public decimal RentalCollections { get; set; }
    public decimal DriverRentShortfall { get; set; }

    public decimal DebtCollections { get; set; }
    public decimal CompanyRefunds { get; set; }

    public decimal MaintenancePaid { get; set; }
    public decimal OtherExpensesPaid { get; set; }

    public decimal TotalCompanyExpenses =>
        MaintenancePaid + OtherExpensesPaid;

    public decimal TotalCashInflows =>
        RentalCollections + DebtCollections;

    public decimal TotalCashOutflows =>
        CompanyRefunds + TotalCompanyExpenses;

    public decimal NetCashFlow =>
        TotalCashInflows - TotalCashOutflows;

    public decimal? CollectionRate =>
        RentDue > 0
            ? Math.Round(RentalCollections / RentDue * 100m, 2)
            : null;
}

public sealed class PeriodAttendanceDto
{
    public int RecordedDays { get; set; }
    public int WorkedDays { get; set; }
    public int OffDays { get; set; }
    public int MaintenanceDays { get; set; }
    public int AbsentDays { get; set; }
    public int NotRecordedDays { get; set; }
}

public sealed class PeriodDebtSummaryDto
{
    public decimal OpeningDriverReceivables { get; set; }
    public decimal OpeningCompanyLiabilities { get; set; }

    public decimal ClosingDriverReceivables { get; set; }
    public decimal ClosingCompanyLiabilities { get; set; }

    public decimal OpeningNetBalance =>
        OpeningDriverReceivables - OpeningCompanyLiabilities;

    public decimal ClosingNetBalance =>
        ClosingDriverReceivables - ClosingCompanyLiabilities;

    public decimal NetBalanceMovement =>
        ClosingNetBalance - OpeningNetBalance;
}

public sealed class PeriodVehicleReportDto
{
    public int VehicleId { get; set; }
    public string VehicleName { get; set; } = string.Empty;
    public bool IsArchived { get; set; }

    public decimal RentDue { get; set; }
    public decimal RentalCollections { get; set; }
    public decimal DriverRentShortfall { get; set; }

    public decimal MaintenancePaid { get; set; }
    public decimal OtherExpensesPaid { get; set; }

    public decimal NetVehicleCashFlow =>
        RentalCollections - MaintenancePaid - OtherExpensesPaid;

    public PeriodAttendanceDto Attendance { get; set; } = new();
}

public sealed class PeriodFleetReportDto
{
    public ReportingPeriodDto Period { get; set; } = new();

    public PeriodCashFlowDto CashFlow { get; set; } = new();

    public PeriodAttendanceDto Attendance { get; set; } = new();

    public PeriodDebtSummaryDto Debt { get; set; } = new();

    public List<PeriodVehicleReportDto> Vehicles
        { get; set; } = new();
}

public sealed class ShareableReportDto
{
    public string Title { get; set; } = string.Empty;

    public string Scope { get; set; } = string.Empty;

    public ReportingPeriodDto Period { get; set; } = new();

    public string Text { get; set; } = string.Empty;
}
