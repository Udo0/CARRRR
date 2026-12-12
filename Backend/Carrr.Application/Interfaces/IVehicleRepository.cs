using Carrr.Application.DTOs;

namespace Carrr.Application.Interfaces;

public interface IVehicleRepository
{
    Task<IReadOnlyList<VehicleDto>> GetAllAsync(
        CancellationToken cancellationToken = default);

    Task<VehicleDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken = default);
}