namespace Carrr.Application.DTOs;

public sealed class VehicleDto
{
    public int VehicleId { get; init; }
    public string? Brand { get; init; }
    public string? Model { get; init; }
    public string? LicensePlate { get; init; }
    public string? OwnershipType { get; init; }
}