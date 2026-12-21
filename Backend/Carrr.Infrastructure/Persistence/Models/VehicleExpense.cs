using System;
using System.Collections.Generic;

namespace Carrr.Infrastructure.Persistence.Models;

public partial class VehicleExpense
{
    public int ExpenseId { get; set; }

    public int VehicleId { get; set; }

    public DateOnly ExpenseDate { get; set; }

    public string ExpenseCategory { get; set; } = null!;

    public string? Description { get; set; }

    public decimal TotalAmount { get; set; }

    public string? Notes { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual Vehicle Vehicle { get; set; } = null!;

    public virtual ICollection<VehicleExpenseAllocation> VehicleExpenseAllocations { get; set; } = new List<VehicleExpenseAllocation>();

    public virtual ICollection<VehicleExpensePayment> VehicleExpensePayments { get; set; } = new List<VehicleExpensePayment>();

    public virtual ICollection<VehicleReserveTransaction> VehicleReserveTransactions { get; set; } = new List<VehicleReserveTransaction>();
}
