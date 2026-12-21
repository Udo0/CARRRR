namespace Carrr.Application.DTOs;

public sealed class DashboardDto
{
    public DateOnly MonthStart { get; set; }

    public decimal RentDue { get; set; }
    public decimal AmountPaid { get; set; }
    public decimal DriverRentShortfall { get; set; }

    public decimal CompanyExpensePaid { get; set; }
    public decimal MaintenancePaid { get; set; }
    public decimal CompanyMaintenancePaid { get; set; }

    public decimal CollectionRate { get; set; }

    public decimal OutstandingDriverDebt { get; set; }
    public decimal CompanyOwesDrivers { get; set; }

    public int DriversWithDebt { get; set; }
    public int YellowAlerts { get; set; }
    public int RedAlerts { get; set; }

    [System.ComponentModel.DataAnnotations.Schema.NotMapped]
public List<VehicleDashboardDto> Vehicles { get; set; }
    = new();
}

public sealed class VehicleDashboardDto
{
    public int VehicleId { get; set; }
    public string VehicleName { get; set; } = "";

    public DateOnly MonthStart { get; set; }

    public decimal RentDue { get; set; }
    public decimal AmountPaid { get; set; }
    public decimal DriverRentShortfall { get; set; }

    public decimal TotalExpensePaid { get; set; }
    public decimal CompanyExpensePaid { get; set; }
    public decimal MaintenancePaid { get; set; }
    public decimal CompanyMaintenancePaid { get; set; }

    public decimal CollectionRate { get; set; }
}