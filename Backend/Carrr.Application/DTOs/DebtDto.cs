namespace Carrr.Application.DTOs;

public class DriverDebtDto
{
    public int DriverId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public decimal Balance { get; set; }

    public string Status =>
        Balance > 0 ? "DriverOwesCompany" :
        Balance < 0 ? "CompanyOwesDriver" :
        "Settled";

    public string AlertLevel =>
        Balance > 1000 ? "Red" :
        Balance > 0 ? "Yellow" :
        "None";
}

public class DebtTransactionDto
{
    public int TransactionId { get; set; }
    public int DriverId { get; set; }
    public DateOnly TransactionDate { get; set; }
    public string TransactionType { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public string? SourceType { get; set; }
    public int? SourceDailyRecordId { get; set; }
    public DateTime CreatedAt { get; set; }

    public Guid? RequestId { get; set; }
    public string? OperationType { get; set; }
    public string? PaymentMethod { get; set; }
}

public class CreateDebtTransactionRequest
{
    public Guid RequestId { get; set; }
    public int DriverId { get; set; }
    public DateOnly TransactionDate { get; set; }
    public string TransactionType { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string? Notes { get; set; }
}

public class CreateDebtSettlementRequest
{
    public Guid RequestId { get; set; }
    public int DriverId { get; set; }
    public DateOnly TransactionDate { get; set; }
    public string SettlementType { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string PaymentMethod { get; set; } = string.Empty;
    public string? Notes { get; set; }
}

public class DebtSettlementResultDto
{
    public DebtTransactionDto Transaction { get; set; } = new();
    public decimal CurrentBalance { get; set; }
    public bool IsReplay { get; set; }
}