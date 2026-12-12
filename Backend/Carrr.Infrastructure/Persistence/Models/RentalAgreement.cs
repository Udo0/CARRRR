using System;
using System.Collections.Generic;

namespace Carrr.Infrastructure.Persistence.Models;

public partial class RentalAgreement
{
    public int AgreementId { get; set; }

    public int AssignmentId { get; set; }

    public decimal DailyRent { get; set; }

    public string WeeklyOffDay { get; set; } = null!;

    public DateOnly StartDate { get; set; }

    public DateOnly? EndDate { get; set; }

    public string? Notes { get; set; }

    public virtual DriverAssignment Assignment { get; set; } = null!;

    public virtual ICollection<VehicleDailyRecord> VehicleDailyRecords { get; set; } = new List<VehicleDailyRecord>();
}
