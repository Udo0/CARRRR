using System.ComponentModel.DataAnnotations;

namespace Carrr.Application.DTOs;

public sealed class DriverRequest
{
    [Required, StringLength(100)]
    public string FullName { get; set; } = "";

    [Required, StringLength(20)]
    public string MobileNumber { get; set; } = "";

    [StringLength(20)]
    public string? NationalId { get; set; }

    [StringLength(250)]
    public string? Address { get; set; }

    [StringLength(20)]
    public string? EmergencyContact { get; set; }

    [Required, StringLength(50)]
    public string LicenseNumber { get; set; } = "";

    public DateOnly? LicenseExpiryDate { get; set; }
}
