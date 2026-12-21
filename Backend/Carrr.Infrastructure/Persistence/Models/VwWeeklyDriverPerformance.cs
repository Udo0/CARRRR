using System;
using System.Collections.Generic;

namespace Carrr.Infrastructure.Persistence.Models;

public partial class VwWeeklyDriverPerformance
{
    public int? DriverId { get; set; }

    public DateOnly? WeekStart { get; set; }

    public int? RecordedVehicleDays { get; set; }

    public int? WorkedVehicleDays { get; set; }

    public int? AbsentVehicleDays { get; set; }

    public int? OffVehicleDays { get; set; }

    public int? MaintenanceVehicleDays { get; set; }

    public decimal? RentDue { get; set; }

    public decimal? AmountPaid { get; set; }

    public decimal? DriverRentShortfall { get; set; }
}
