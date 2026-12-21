using System.ComponentModel.DataAnnotations;

namespace Carrr.Application.DTOs;

public class ExpenseDto
{
    public int ExpenseId { get; set; }
    public int VehicleId { get; set; }
    public string VehicleName { get; set; } = "";
    public DateOnly ExpenseDate { get; set; }
    public string ExpenseCategory { get; set; } = "";
    public string? Description { get; set; }

    public decimal TotalAmount { get; set; }
    public decimal TotalPaid { get; set; }
    public decimal CompanyPaid { get; set; }
    public decimal DriverPaid { get; set; }
    public decimal OwnerPaid { get; set; }
    public decimal RemainingAmount { get; set; }

    public decimal TotalAllocated { get; set; }
    public decimal UnallocatedAmount { get; set; }

    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; }

    public List<ExpensePaymentDto> Payments { get; set; } = new();
    public List<ExpenseAllocationDto> Allocations { get; set; } = new();
}

public class ExpensePaymentDto
{
    public int ExpensePaymentId { get; set; }
    public int ExpenseId { get; set; }
    public DateTime PaymentDateTime { get; set; }
    public string PaidByParty { get; set; } = "";
    public int? PaidByDriverId { get; set; }
    public int? PaidByOwnerId { get; set; }
    public decimal Amount { get; set; }
    public string? PaymentMethod { get; set; }
    public string? Notes { get; set; }
}

public class ExpenseAllocationDto
{
    public int ExpenseAllocationId { get; set; }
    public int ExpenseId { get; set; }
    public string ResponsibleParty { get; set; } = "";
    public int? ResponsibleDriverId { get; set; }
    public int? ResponsibleOwnerId { get; set; }
    public decimal Amount { get; set; }
    public string? Notes { get; set; }
}

public class ExpenseRequest
{
    public Guid? RequestId { get; set; }

    [Range(1, int.MaxValue)]
    public int VehicleId { get; set; }

    public DateOnly ExpenseDate { get; set; }

    [Required]
    [StringLength(50)]
    public string ExpenseCategory { get; set; } = "";

    [StringLength(500)]
    public string? Description { get; set; }

    [Range(typeof(decimal), "0.01", "99999999.99")]
    public decimal TotalAmount { get; set; }

    [StringLength(500)]
    public string? Notes { get; set; }
}

public class ExpensePaymentRequest
{
    public Guid? RequestId { get; set; }

    public DateTime PaymentDateTime { get; set; }

    [Required]
    [StringLength(20)]
    public string PaidByParty { get; set; } = "";

    public int? PaidByDriverId { get; set; }
    public int? PaidByOwnerId { get; set; }

    [Range(typeof(decimal), "0.01", "99999999.99")]
    public decimal Amount { get; set; }

    [StringLength(40)]
    public string? PaymentMethod { get; set; }

    [StringLength(500)]
    public string? Notes { get; set; }
}

public class ExpenseAllocationRequest
{
    public Guid? RequestId { get; set; }

    [Required]
    [StringLength(20)]
    public string ResponsibleParty { get; set; } = "";

    public int? ResponsibleDriverId { get; set; }
    public int? ResponsibleOwnerId { get; set; }

    [Range(typeof(decimal), "0.01", "99999999.99")]
    public decimal Amount { get; set; }

    [StringLength(500)]
    public string? Notes { get; set; }
}
