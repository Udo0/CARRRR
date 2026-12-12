using System.ComponentModel.DataAnnotations;

namespace Carrr.Application.DTOs;

public sealed class DailyRecordDto
{
    public int DailyRecordId { get; set; }
    public int VehicleId { get; set; }
    public int? AgreementId { get; set; }
    public int? DriverId { get; set; }

    public string VehicleName { get; set; } = "";
    public string? DriverName { get; set; }

    public DateOnly RecordDate { get; set; }

    public string DayStatus { get; set; } = "";

    public decimal? AgreementRate { get; set; }
    public decimal RentDue { get; set; }
    public decimal AmountPaid { get; set; }

    public string RentResponsibility { get; set; } = "";

    public decimal RentShortfall =>
        RentResponsibility == "Driver"
        ? Math.Max(0, RentDue - AmountPaid)
        : 0;

    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class DailyRecordRequest
{
    [Range(1, int.MaxValue)]
    public int VehicleId { get; set; }

    [Required]
    public DateOnly? RecordDate { get; set; }

    [Required]
    [MaxLength(20)]
    public string DayStatus { get; set; } = "";

    public decimal? RentDue { get; set; }

    [Required]
    public decimal? AmountPaid { get; set; }

    [Required]
    [MaxLength(20)]
    public string RentResponsibility { get; set; } = "";

    [MaxLength(250)]
    public string? Notes { get; set; }
}

public sealed class DailyRecordException : Exception
{
    public int StatusCode { get; }

    public DailyRecordException(
        int statusCode, string message)
        : base(message)
    {
        StatusCode = statusCode;
    }
}