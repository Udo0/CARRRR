using Carrr.Application.DTOs;

namespace Carrr.Application.Interfaces;

public interface IVehicleRepository
{
    Task<IReadOnlyList<VehicleDto>> GetAllAsync(
        CancellationToken cancellationToken = default);

    Task<VehicleDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken = default);

    Task<VehicleDto> CreateAsync(
        VehicleRequest request,
        CancellationToken cancellationToken = default);

    Task<VehicleDto?> UpdateAsync(
        int id,
        VehicleRequest request,
        CancellationToken cancellationToken = default);

    Task<bool> DeleteAsync(
        int id,
        CancellationToken cancellationToken = default);

    Task<bool> SetArchivedAsync(
        int id,
        bool isArchived,
        CancellationToken cancellationToken = default);
}
