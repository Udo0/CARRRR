namespace Carrr.Application.DTOs;

public sealed class FleetCashFlowDto
{
    public DateTime MonthStart { get; set; }

    public decimal RentalCollections { get; set; }
    public decimal DebtCollections { get; set; }
    public decimal CompanyRefunds { get; set; }

    public decimal MaintenancePaid { get; set; }
    public decimal OtherExpensesPaid { get; set; }

    public decimal TotalCompanyExpenses { get; set; }
    public decimal TotalCashInflows { get; set; }
    public decimal TotalCashOutflows { get; set; }
    public decimal NetCashFlow { get; set; }
}

public sealed class DriverDebtActivityDto
{
    public int DriverId { get; set; }
    public DateTime MonthStart { get; set; }

    public decimal DebtCollections { get; set; }
    public decimal CompanyRefunds { get; set; }

    public decimal AutomaticRentAdjustments { get; set; }
    public decimal ManualAdjustments { get; set; }

    public decimal NetBalanceMovement { get; set; }
    public long TransactionCount { get; set; }
}

public sealed class HistoricalDebtBalanceDto
{
    public int DriverId { get; set; }
    public decimal HistoricalBalance { get; set; }
}

public sealed class FleetFinancialReportDto
{
    public int Year { get; set; }
    public int Month { get; set; }

    public DateOnly PeriodStart { get; set; }
    public DateOnly PeriodEnd { get; set; }
    public DateOnly BalanceAsOfDate { get; set; }

    public FleetCashFlowDto CashFlow { get; set; } = new();

    public decimal OpeningDriverReceivables { get; set; }
    public decimal OpeningCompanyLiabilities { get; set; }

    public decimal ClosingDriverReceivables { get; set; }
    public decimal ClosingCompanyLiabilities { get; set; }

    public decimal OpeningNetDebtBalance =>
        OpeningDriverReceivables - OpeningCompanyLiabilities;

    public decimal ClosingNetDebtBalance =>
        ClosingDriverReceivables - ClosingCompanyLiabilities;
}

public sealed class DriverFinancialReportDto
{
    public int DriverId { get; set; }
    public string DriverName { get; set; } = string.Empty;

    public int Year { get; set; }
    public int Month { get; set; }

    public decimal RentDue { get; set; }
    public decimal RentCollected { get; set; }
    public decimal RentShortfall { get; set; }

    public int WorkedDays { get; set; }
    public int OffDays { get; set; }
    public int AbsentDays { get; set; }
    public int MaintenanceDays { get; set; }

    public decimal OpeningDebtBalance { get; set; }
    public decimal ClosingDebtBalance { get; set; }

    public decimal DebtCollections { get; set; }
    public decimal CompanyRefunds { get; set; }
    public decimal AutomaticRentAdjustments { get; set; }
    public decimal ManualAdjustments { get; set; }

    public decimal NetDebtMovement =>
        ClosingDebtBalance - OpeningDebtBalance;
}
