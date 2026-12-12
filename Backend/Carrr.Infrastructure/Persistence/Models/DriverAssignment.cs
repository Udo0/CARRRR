using System;
using System.Collections.Generic;

namespace Carrr.Infrastructure.Persistence.Models;

public partial class DriverAssignment
{
    public int AssignmentId { get; set; }

    public int VehicleId { get; set; }

    public int DriverId { get; set; }

    public DateTime StartDateTime { get; set; }

    public DateTime? EndDateTime { get; set; }

    public virtual Driver Driver { get; set; } = null!;

    public virtual ICollection<RentalAgreement> RentalAgreements { get; set; } = new List<RentalAgreement>();

    public virtual Vehicle Vehicle { get; set; } = null!;
}
