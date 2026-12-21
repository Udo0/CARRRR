using System;
using System.Collections.Generic;

namespace Carrr.Infrastructure.Persistence.Models;

public partial class VwVehicleMaintenanceHistory
{
    public int ExpenseId { get; set; }

    public int VehicleId { get; set; }

    public DateOnly ExpenseDate { get; set; }

    public string? Description { get; set; }

    public decimal TotalAmount { get; set; }

    public decimal? TotalPaid { get; set; }

    public decimal? CompanyPaid { get; set; }

    public decimal? UnpaidAmount { get; set; }
}
