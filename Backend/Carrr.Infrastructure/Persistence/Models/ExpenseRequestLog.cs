using System;

namespace Carrr.Infrastructure.Persistence.Models;

public sealed class ExpenseRequestLog
{
    public Guid RequestId { get; set; }

    public string OperationType { get; set; } = null!;

    public int ExpenseId { get; set; }

    public byte[] RequestHash { get; set; } = null!;

    public DateTime CreatedAtUtc { get; set; }
}
