using System.ComponentModel.DataAnnotations;

namespace Carrr.Application.DTOs;

public sealed class AssignmentDto
{
    public int AssignmentId { get; init; }
    public int VehicleId { get; init; }
    public int DriverId { get; init; }
    public string DriverName { get; init; } = "";
    public string VehicleName { get; init; } = "";
    public DateTime StartDateTime { get; init; }
    public DateTime? EndDateTime { get; init; }
}

public sealed class AssignmentRequest
{
    [Range(1, int.MaxValue)]
    public int VehicleId { get; set; }

    [Range(1, int.MaxValue)]
    public int DriverId { get; set; }

    [Required]
    public DateTime? StartDateTime { get; set; }
}

public sealed class EndAssignmentRequest
{
    [Required]
    public DateTime? EndDateTime { get; set; }
}
