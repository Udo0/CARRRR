namespace Carrr.Application.DTOs;

public sealed class DriverDto
{
    public int DriverId { get; init; }
    public string FullName { get; init; } = "";
    public string MobileNumber { get; init; } = "";
    public string LicenseNumber { get; init; } = "";
    public DateOnly? LicenseExpiryDate { get; init; }
}
