namespace Carrr.Application.DTOs;

public sealed class DriverDto
{
    public int DriverId { get; init; }
    public string FullName { get; init; } = "";
    public string MobileNumber { get; init; } = "";
    public string? NationalId { get; init; }
    public string? Address { get; init; }
    public string? EmergencyContact { get; init; }
    public string LicenseNumber { get; init; } = "";
    public DateOnly? LicenseExpiryDate { get; init; }

    public bool IsArchived { get; init; }

    public DateTime? ArchivedAt { get; init; }
}
