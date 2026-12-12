using Carrr.Application.DTOs;
using Carrr.Application.Interfaces;
using Carrr.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Carrr.Infrastructure.Repositories;

public sealed class VehicleRepository : IVehicleRepository
{
    private readonly CarrrDbContext _context;

    public VehicleRepository(CarrrDbContext context)
    {
        _context = context;
    }

    private IQueryable<VehicleDto> Query()
    {
        return _context.Vehicles
            .AsNoTracking()
            .Select(v => new VehicleDto
            {
                VehicleId = v.VehicleId,
                Brand = v.Brand,
                Model = v.Model,
                LicensePlate = v.LicensePlate,
                OwnershipType = v.OwnershipType
            });
    }

    public async Task<IReadOnlyList<VehicleDto>> GetAllAsync(
        CancellationToken cancellationToken = default)
    {
        return await Query()
            .OrderBy(v => v.VehicleId)
            .ToListAsync(cancellationToken);
    }

    public async Task<VehicleDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken = default)
    {
        return await Query()
            .FirstOrDefaultAsync(
                v => v.VehicleId == id,
                cancellationToken);
    }
}