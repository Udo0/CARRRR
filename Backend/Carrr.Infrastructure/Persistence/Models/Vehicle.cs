using System;
using System.Collections.Generic;

namespace Carrr.Infrastructure.Persistence.Models;

public partial class Vehicle
{
    public int VehicleId { get; set; }

    public string Brand { get; set; } = null!;

    public string Model { get; set; } = null!;

    public int VehicleYear { get; set; }

    public string ChassisNumber { get; set; } = null!;

    public string EngineNumber { get; set; } = null!;

    public string LicensePlate { get; set; } = null!;

    public DateOnly LicenseExpiryDate { get; set; }

    public string OwnershipType { get; set; } = null!;

    public int? OwnerId { get; set; }

    public bool IsArchived { get; set; }

    public DateTime? ArchivedAt { get; set; }

    public virtual ICollection<DriverAssignment> DriverAssignments { get; set; } = new List<DriverAssignment>();

    public virtual Owner? Owner { get; set; }

    public virtual ICollection<VehicleDailyRecord> VehicleDailyRecords { get; set; } = new List<VehicleDailyRecord>();

    public virtual ICollection<VehicleExpense> VehicleExpenses { get; set; } = new List<VehicleExpense>();

    public virtual ICollection<VehicleReserveRate> VehicleReserveRates { get; set; } = new List<VehicleReserveRate>();

    public virtual ICollection<VehicleReserveTransaction> VehicleReserveTransactions { get; set; } = new List<VehicleReserveTransaction>();
}