using System;
using System.Collections.Generic;

namespace Carrr.Infrastructure.Persistence.Models;

public partial class VwDailyVehiclePerformance
{
    public int DailyRecordId { get; set; }

    public int VehicleId { get; set; }

    public int? DriverId { get; set; }

    public int? AgreementId { get; set; }

    public DateOnly RecordDate { get; set; }

    public string DayStatus { get; set; } = null!;

    public string RentResponsibility { get; set; } = null!;

    public decimal RentDue { get; set; }

    public decimal AmountPaid { get; set; }

    public decimal? DriverRentShortfall { get; set; }

    public int WorkedDay { get; set; }

    public int AbsentDay { get; set; }

    public int OffDay { get; set; }

    public int MaintenanceDay { get; set; }

    public DateOnly? WeekStart { get; set; }

    public DateOnly? MonthStart { get; set; }
}
