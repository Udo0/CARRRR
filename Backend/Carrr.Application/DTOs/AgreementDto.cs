using System.ComponentModel.DataAnnotations;

namespace Carrr.Application.DTOs;

public sealed class AgreementDto
{
    public int AgreementId { get; init; }
    public int AssignmentId { get; init; }
    public int VehicleId { get; init; }
    public int DriverId { get; init; }
    public string DriverName { get; init; } = "";
    public string VehicleName { get; init; } = "";
    public decimal DailyRent { get; init; }
    public string WeeklyOffDay { get; init; } = "";
    public DateOnly StartDate { get; init; }
    public DateOnly? EndDate { get; init; }
    public string? Notes { get; init; }
}

public class AgreementTermsRequest
{
    [Range(typeof(decimal), "0.01", "99999999.99")]
    public decimal DailyRent { get; set; }

    [Required, StringLength(10)]
    public string WeeklyOffDay { get; set; } = "Not Fixed";

    [Required]
    public DateOnly? StartDate { get; set; }

    [StringLength(250)]
    public string? Notes { get; set; }
}

public sealed class AgreementRequest : AgreementTermsRequest
{
    [Range(1, int.MaxValue)]
    public int AssignmentId { get; set; }
}

public sealed class EndAgreementRequest
{
    [Required]
    public DateOnly? EndDate { get; set; }
}
