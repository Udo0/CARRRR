using System;
using System.Collections.Generic;

namespace Carrr.Infrastructure.Persistence.Models;

public partial class VehicleExpensePayment
{
    public int ExpensePaymentId { get; set; }

    public int ExpenseId { get; set; }

    public DateTime PaymentDateTime { get; set; }

    public string PaidByParty { get; set; } = null!;

    public int? PaidByDriverId { get; set; }

    public int? PaidByOwnerId { get; set; }

    public decimal Amount { get; set; }

    public string? PaymentMethod { get; set; }

    public string? Notes { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual VehicleExpense Expense { get; set; } = null!;

    public virtual Driver? PaidByDriver { get; set; }

    public virtual Owner? PaidByOwner { get; set; }
}
