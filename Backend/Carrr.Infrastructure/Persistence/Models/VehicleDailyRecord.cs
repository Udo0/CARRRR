using System;
using System.Collections.Generic;

namespace Carrr.Infrastructure.Persistence.Models;

public partial class VehicleDailyRecord
{
    public int DailyRecordId { get; set; }

    public int VehicleId { get; set; }

    public int? AgreementId { get; set; }

    public DateOnly RecordDate { get; set; }

    public string DayStatus { get; set; } = null!;

    public decimal RentDue { get; set; }

    public string RentResponsibility { get; set; } = null!;

    public string? Notes { get; set; }

    public DateTime CreatedAt { get; set; }

    public decimal AmountPaid { get; set; }

    public virtual RentalAgreement? Agreement { get; set; }

    public virtual ICollection<DriverManualTransaction> DriverManualTransactions { get; set; } = new List<DriverManualTransaction>();

    public virtual Vehicle Vehicle { get; set; } = null!;

    public virtual VehicleReserveTransaction? VehicleReserveTransaction { get; set; }
}
