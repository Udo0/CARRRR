using System;
using System.Collections.Generic;

namespace Carrr.Infrastructure.Persistence.Models;

public partial class VehicleExpenseAllocation
{
    public int ExpenseAllocationId { get; set; }

    public int ExpenseId { get; set; }

    public string ResponsibleParty { get; set; } = null!;

    public int? ResponsibleDriverId { get; set; }

    public int? ResponsibleOwnerId { get; set; }

    public decimal Amount { get; set; }

    public string? Notes { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual VehicleExpense Expense { get; set; } = null!;

    public virtual Driver? ResponsibleDriver { get; set; }

    public virtual Owner? ResponsibleOwner { get; set; }
}
