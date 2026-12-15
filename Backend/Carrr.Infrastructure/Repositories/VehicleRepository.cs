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
                OwnershipType = v.OwnershipType,
                VehicleYear = v.VehicleYear,
                ChassisNumber = v.ChassisNumber,
                EngineNumber = v.EngineNumber,
                LicenseExpiryDate = v.LicenseExpiryDate,
                IsArchived = v.IsArchived,
                ArchivedAt = v.ArchivedAt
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
            OwnershipType = vehicle.OwnershipType,
            VehicleYear = vehicle.VehicleYear,
            ChassisNumber = vehicle.ChassisNumber,
            EngineNumber = vehicle.EngineNumber,
            LicenseExpiryDate = vehicle.LicenseExpiryDate,
            IsArchived = vehicle.IsArchived,
            ArchivedAt = vehicle.ArchivedAt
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

    public async Task<bool> DeleteAsync(
        int id,
        CancellationToken cancellationToken = default)
    {
        var vehicle = await _context.Vehicles
            .FirstOrDefaultAsync(
                v => v.VehicleId == id,
                cancellationToken);

        if (vehicle is null)
            return false;

        _context.Vehicles.Remove(vehicle);

        try
        {
            await _context.SaveChangesAsync(cancellationToken);
            return true;
        }
        catch (DbUpdateException ex)
            when (ex.InnerException is SqlException sql &&
                  sql.Number == 547)
        {
            throw new InvalidOperationException(
                "This vehicle has related records and cannot be deleted.", ex);
        }
    }

    public async Task<bool> SetArchivedAsync(
        int id,
        bool isArchived,
        CancellationToken cancellationToken = default)
    {
        await using var transaction =
            await _context.Database.BeginTransactionAsync(
                System.Data.IsolationLevel.Serializable,
                cancellationToken);

        var vehicle = await _context.Vehicles
            .FirstOrDefaultAsync(
                v => v.VehicleId == id,
                cancellationToken);

        if (vehicle is null)
            return false;

        if (vehicle.IsArchived == isArchived)
            return true;

        if (isArchived)
        {
            var now = DateTime.Now;
            var today = DateOnly.FromDateTime(now);

            var hasAssignment =
                await _context.Set<DriverAssignment>()
                    .AnyAsync(a =>
                        a.VehicleId == id &&
                        (a.EndDateTime == null ||
                         a.EndDateTime >= now),
                        cancellationToken);

            var hasAgreement =
                await _context.Set<RentalAgreement>()
                    .AnyAsync(a =>
                        a.Assignment.VehicleId == id &&
                        (a.EndDate == null ||
                         a.EndDate >= today),
                        cancellationToken);

            if (hasAssignment || hasAgreement)
            {
                throw new InvalidOperationException(
                    "End current or scheduled assignments and agreements before archiving this vehicle.");
            }
        }

        vehicle.IsArchived = isArchived;

        vehicle.ArchivedAt = isArchived
            ? DateTime.UtcNow
            : null;

        await _context.SaveChangesAsync(cancellationToken);

        await transaction.CommitAsync(cancellationToken);

        return true;
    }
}
