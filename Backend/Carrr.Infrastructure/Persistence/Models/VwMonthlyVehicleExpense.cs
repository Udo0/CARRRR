using System;
using System.Collections.Generic;

namespace Carrr.Infrastructure.Persistence.Models;

public partial class VwMonthlyVehicleExpense
{
    public int VehicleId { get; set; }

    public DateOnly? MonthStart { get; set; }

    public decimal? TotalPaid { get; set; }

    public decimal? CompanyPaid { get; set; }

    public decimal? MaintenancePaid { get; set; }

    public decimal? CompanyMaintenancePaid { get; set; }
}
