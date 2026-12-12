using System;
using System.Collections.Generic;

namespace Carrr.Infrastructure.Persistence.Models;

public partial class VwMonthlyVehicleFinancial
{
    public int VehicleId { get; set; }

    public DateOnly? MonthStart { get; set; }

    public decimal? RentDue { get; set; }

    public decimal? AmountPaid { get; set; }

    public decimal? DriverRentShortfall { get; set; }

    public decimal? TotalExpensePaid { get; set; }

    public decimal? CompanyExpensePaid { get; set; }

    public decimal? MaintenancePaid { get; set; }

    public decimal? CompanyMaintenancePaid { get; set; }

    public decimal? NetRentAfterCompanyExpenses { get; set; }

    public decimal? CollectionRate { get; set; }
}
