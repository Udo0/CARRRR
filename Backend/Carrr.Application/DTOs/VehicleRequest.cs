using System.ComponentModel.DataAnnotations;

namespace Carrr.Application.DTOs;

public sealed class VehicleRequest
{
    [Required, StringLength(50)]
    public string Brand { get; set; } = "";

    [Required, StringLength(50)]
    public string Model { get; set; } = "";

    [Range(1900, 2100)]
    public int VehicleYear { get; set; }

    [Required, StringLength(50)]
    public string ChassisNumber { get; set; } = "";

    [Required, StringLength(50)]
    public string EngineNumber { get; set; } = "";

    [Required, StringLength(30)]
    public string LicensePlate { get; set; } = "";

    [Required]
    public DateOnly? LicenseExpiryDate { get; set; }
}