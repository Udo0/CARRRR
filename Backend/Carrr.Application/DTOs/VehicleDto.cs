namespace Carrr.Application.DTOs;

public sealed class VehicleDto
{
    public int VehicleId { get; init; }
    public string? Brand { get; init; }
    public string? Model { get; init; }
    public string? LicensePlate { get; init; }
    public string? OwnershipType { get; init; }

    public int? VehicleYear { get; init; }
    public string? ChassisNumber { get; init; }
    public string? EngineNumber { get; init; }
    public DateOnly? LicenseExpiryDate { get; init; }

    public bool IsArchived { get; init; }
    public DateTime? ArchivedAt { get; init; }
}