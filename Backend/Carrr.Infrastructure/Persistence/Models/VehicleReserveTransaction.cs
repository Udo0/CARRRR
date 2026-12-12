using System;
using System.Collections.Generic;

namespace Carrr.Infrastructure.Persistence.Models;

public partial class VehicleReserveTransaction
{
    public int ReserveTransactionId { get; set; }

    public int VehicleId { get; set; }

    public DateOnly TransactionDate { get; set; }

    public string TransactionType { get; set; } = null!;

    public decimal Amount { get; set; }

    public int? DailyRecordId { get; set; }

    public int? ExpenseId { get; set; }

    public string? Notes { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual VehicleDailyRecord? DailyRecord { get; set; }

    public virtual VehicleExpense? Expense { get; set; }

    public virtual Vehicle Vehicle { get; set; } = null!;
}
