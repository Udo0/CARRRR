using System;
using System.Collections.Generic;

namespace Carrr.Infrastructure.Persistence.Models;

public partial class Owner
{
    public int OwnerId { get; set; }

    public string FullName { get; set; } = null!;

    public string MobileNumber { get; set; } = null!;

    public string? NationalId { get; set; }

    public string? Address { get; set; }

    public virtual ICollection<VehicleExpenseAllocation> VehicleExpenseAllocations { get; set; } = new List<VehicleExpenseAllocation>();

    public virtual ICollection<VehicleExpensePayment> VehicleExpensePayments { get; set; } = new List<VehicleExpensePayment>();

    public virtual ICollection<Vehicle> Vehicles { get; set; } = new List<Vehicle>();
}
