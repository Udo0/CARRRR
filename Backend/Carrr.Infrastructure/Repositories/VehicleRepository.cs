using Carrr.Application.DTOs;
using Carrr.Application.Interfaces;
using Carrr.Infrastructure.Persistence;
using Carrr.Infrastructure.Persistence.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Data.SqlClient;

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

    public async Task<VehicleDto> CreateAsync(
        VehicleRequest request,
        CancellationToken cancellationToken = default)
    {
        var vehicle = new Vehicle
        {
            OwnershipType = "Company-Owned",
            OwnerId = null
        };

        ApplyRequest(vehicle, request);

        _context.Vehicles.Add(vehicle);

        await SaveAsync(cancellationToken);

        return ToDto(vehicle);
    }

    public async Task<VehicleDto?> UpdateAsync(
        int id,
        VehicleRequest request,
        CancellationToken cancellationToken = default)
    {
        var vehicle = await _context.Vehicles
            .FirstOrDefaultAsync(
                v => v.VehicleId == id &&
                     v.OwnershipType == "Company-Owned",
                cancellationToken);

        if (vehicle is null)
            return null;

        ApplyRequest(vehicle, request);

        await SaveAsync(cancellationToken);

        return ToDto(vehicle);
    }

    private static void ApplyRequest(
        Vehicle vehicle,
        VehicleRequest request)
    {
        vehicle.Brand = request.Brand.Trim();
        vehicle.Model = request.Model.Trim();
        vehicle.VehicleYear = request.VehicleYear;
        vehicle.ChassisNumber = request.ChassisNumber.Trim();
        vehicle.EngineNumber = request.EngineNumber.Trim();
        vehicle.LicensePlate = request.LicensePlate.Trim();
        vehicle.LicenseExpiryDate =
            request.LicenseExpiryDate!.Value;
    }

    private static VehicleDto ToDto(Vehicle vehicle)
    {
        return new VehicleDto
        {
            VehicleId = vehicle.VehicleId,
            Brand = vehicle.Brand,
            Model = vehicle.Model,
            LicensePlate = vehicle.LicensePlate,
            OwnershipType = vehicle.OwnershipType
        };
    }

    private async Task SaveAsync(
        CancellationToken cancellationToken)
    {
        try
        {
            await _context.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex)
            when (ex.InnerException is SqlException sql &&
                  sql.Number is 2601 or 2627)
        {
            throw new DuplicateVehicleException();
        }
    }
}