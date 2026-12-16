using System;
using System.Collections.Generic;

namespace Carrr.Infrastructure.Persistence.Models;

public partial class Driver
{
    public int DriverId { get; set; }

    public string FullName { get; set; } = null!;

    public string MobileNumber { get; set; } = null!;

    public string? NationalId { get; set; }

    public string? Address { get; set; }

    public string? EmergencyContact { get; set; }

    public string LicenseNumber { get; set; } = null!;

    public DateOnly? LicenseExpiryDate { get; set; }

    public bool IsArchived { get; set; }

    public DateTime? ArchivedAt { get; set; }

    public virtual ICollection<DriverAssignment> DriverAssignments { get; set; } = new List<DriverAssignment>();

    public virtual ICollection<DriverManualTransaction> DriverManualTransactions { get; set; } = new List<DriverManualTransaction>();

    public virtual ICollection<DriverPayment> DriverPayments { get; set; } = new List<DriverPayment>();

    public virtual ICollection<DriverRefund> DriverRefunds { get; set; } = new List<DriverRefund>();

    public virtual ICollection<VehicleExpenseAllocation> VehicleExpenseAllocations { get; set; } = new List<VehicleExpenseAllocation>();

    public virtual ICollection<VehicleExpensePayment> VehicleExpensePayments { get; set; } = new List<VehicleExpensePayment>();
}
