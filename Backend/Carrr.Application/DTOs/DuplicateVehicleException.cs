namespace Carrr.Application.DTOs;

public sealed class DuplicateVehicleException : Exception
{
    public DuplicateVehicleException()
        : base("License plate, chassis number or engine number already exists.")
    {
    }
}