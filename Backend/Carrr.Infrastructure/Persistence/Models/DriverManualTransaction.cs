using System;
using System.Collections.Generic;

namespace Carrr.Infrastructure.Persistence.Models;

public partial class DriverManualTransaction
{
    public int TransactionId { get; set; }

    public int DriverId { get; set; }

    public DateOnly TransactionDate { get; set; }

    public string TransactionType { get; set; } = null!;

    public decimal Amount { get; set; }

    public string Reason { get; set; } = null!;

    public string? Notes { get; set; }

    public DateTime CreatedAt { get; set; }

    public string? SourceType { get; set; }

    public int? SourceDailyRecordId { get; set; }

    public Guid? RequestId { get; set; }

public string? OperationType { get; set; }

public string? PaymentMethod { get; set; }

    public virtual Driver Driver { get; set; } = null!;

    public virtual VehicleDailyRecord? SourceDailyRecord { get; set; }
}
