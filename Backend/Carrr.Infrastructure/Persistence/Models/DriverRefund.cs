using System;
using System.Collections.Generic;

namespace Carrr.Infrastructure.Persistence.Models;

public partial class DriverRefund
{
    public int RefundId { get; set; }

    public int DriverId { get; set; }

    public decimal Amount { get; set; }

    public DateTime RefundDateTime { get; set; }

    public string? RefundMethod { get; set; }

    public string? Notes { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual Driver Driver { get; set; } = null!;
}
