using System;
using System.Collections.Generic;

namespace Carrr.Infrastructure.Persistence.Models;

public partial class VwMonthlyDriverKpi
{
    public int? DriverId { get; set; }

    public DateOnly? MonthStart { get; set; }

    public int? RecordedVehicleDays { get; set; }

    public int? WorkedVehicleDays { get; set; }

    public int? AbsentVehicleDays { get; set; }

    public int? OffVehicleDays { get; set; }

    public int? MaintenanceVehicleDays { get; set; }

    public decimal? RentDue { get; set; }

    public decimal? AmountPaid { get; set; }

    public decimal? DriverRentShortfall { get; set; }

    public decimal? CollectionRate { get; set; }

    public decimal? RecordedAttendanceRate { get; set; }
}
