namespace Carrr.Application.DTOs;

public sealed class VehicleFinancialReportDto
{
    public int VehicleId { get; set; }
    public string VehicleName { get; set; } = string.Empty;
    public bool IsArchived { get; set; }

    public int Year { get; set; }
    public int Month { get; set; }

    public DateOnly PeriodStart { get; set; }
    public DateOnly PeriodEnd { get; set; }

    public decimal RentDue { get; set; }
    public decimal RentalCollections { get; set; }
    public decimal DriverRentShortfall { get; set; }

    public decimal TotalExpensePaid { get; set; }
    public decimal CompanyExpensePaid { get; set; }
    public decimal DriverExpensePaid { get; set; }
    public decimal OwnerExpensePaid { get; set; }
    public decimal OtherPartyExpensePaid { get; set; }

    public decimal CompanyMaintenancePaid { get; set; }
    public decimal CompanyOtherExpensesPaid { get; set; }

    public int RecordedDays { get; set; }
    public int WorkedDays { get; set; }
    public int OffDays { get; set; }
    public int MaintenanceDays { get; set; }
    public int AbsentDays { get; set; }

    public decimal NetVehicleCashFlow =>
        RentalCollections - CompanyExpensePaid;

    public decimal? CollectionRate =>
        RentDue > 0
            ? Math.Round(
                RentalCollections / RentDue * 100m,
                2)
            : null;
}

public sealed class MaintenanceExpenseReportDto
{
    public int ExpenseId { get; set; }
    public int VehicleId { get; set; }
    public string VehicleName { get; set; } = string.Empty;

    public DateOnly ExpenseDate { get; set; }

    public string ExpenseCategory { get; set; } = string.Empty;
    public string? Description { get; set; }

    public decimal TotalAmount { get; set; }

    public decimal PaidBeforePeriod { get; set; }
    public decimal PaidDuringPeriod { get; set; }

    public decimal CompanyPaidDuringPeriod { get; set; }
    public decimal DriverPaidDuringPeriod { get; set; }
    public decimal OwnerPaidDuringPeriod { get; set; }
    public decimal OtherPartyPaidDuringPeriod { get; set; }

    public decimal TotalPaidAsOfPeriodEnd =>
        PaidBeforePeriod + PaidDuringPeriod;

    public decimal OutstandingAsOfPeriodEnd =>
        TotalAmount - TotalPaidAsOfPeriodEnd;
}

public sealed class MaintenanceReportDto
{
    public int Year { get; set; }
    public int Month { get; set; }

    public DateOnly PeriodStart { get; set; }
    public DateOnly PeriodEnd { get; set; }

    public int? VehicleId { get; set; }

    public decimal NewMaintenanceCosts { get; set; }

    public decimal TotalMaintenancePaid { get; set; }
    public decimal CompanyMaintenancePaid { get; set; }
    public decimal DriverMaintenancePaid { get; set; }
    public decimal OwnerMaintenancePaid { get; set; }
    public decimal OtherPartyMaintenancePaid { get; set; }

    public decimal OutstandingMaintenanceAsOfPeriodEnd
        { get; set; }

    public List<MaintenanceExpenseReportDto> Expenses
        { get; set; } = new();
}
