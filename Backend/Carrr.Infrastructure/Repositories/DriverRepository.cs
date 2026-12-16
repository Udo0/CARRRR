using Carrr.Application.DTOs;
using Carrr.Application.Interfaces;
using Carrr.Infrastructure.Persistence;
using Carrr.Infrastructure.Persistence.Models;
using Microsoft.EntityFrameworkCore;

namespace Carrr.Infrastructure.Repositories;

public sealed class DriverRepository : IDriverRepository
{
    private readonly CarrrDbContext _context;

    public DriverRepository(CarrrDbContext context)
    {
        _context = context;
    }

    private IQueryable<DriverDto> Query()
    {
        return _context.Drivers.AsNoTracking()
            .Select(d => new DriverDto
            {
                DriverId = d.DriverId,
                FullName = d.FullName,
                MobileNumber = d.MobileNumber,
                NationalId = d.NationalId,
                Address = d.Address,
                EmergencyContact = d.EmergencyContact,
                LicenseNumber = d.LicenseNumber,
                LicenseExpiryDate = d.LicenseExpiryDate,
                IsArchived = d.IsArchived,
                ArchivedAt = d.ArchivedAt
            });
    }

    public async Task<IReadOnlyList<DriverDto>> GetAllAsync(
        CancellationToken ct = default)
    {
        return await Query()
            .OrderBy(d => d.DriverId)
            .ToListAsync(ct);
    }

    public async Task<DriverDto?> GetByIdAsync(
        int id, CancellationToken ct = default)
    {
        return await Query()
            .FirstOrDefaultAsync(d => d.DriverId == id, ct);
    }

    public async Task<DriverDto> CreateAsync(
        DriverRequest request, CancellationToken ct = default)
    {
        await CheckDuplicateAsync(request, null, ct);

        var driver = new Driver();

        ApplyRequest(driver, request);

        _context.Drivers.Add(driver);

        await _context.SaveChangesAsync(ct);

        return ToDto(driver);
    }

    public async Task<DriverDto?> UpdateAsync(
        int id, DriverRequest request, CancellationToken ct = default)
    {
        var driver = await _context.Drivers
            .FirstOrDefaultAsync(d => d.DriverId == id, ct);

        if (driver is null)
            return null;

        await CheckDuplicateAsync(request, id, ct);

        ApplyRequest(driver, request);

        await _context.SaveChangesAsync(ct);

        return ToDto(driver);
    }

    private async Task CheckDuplicateAsync(
        DriverRequest request,
        int? excludedId,
        CancellationToken ct)
    {
        var nationalId = Normalize(request.NationalId);
        var license = request.LicenseNumber.Trim();

        var exists = await _context.Drivers.AnyAsync(d =>
            (!excludedId.HasValue || d.DriverId != excludedId.Value)
            &&
            (
                d.LicenseNumber == license ||
                (nationalId != null && d.NationalId == nationalId)
            ), ct);

        if (exists)
            throw new DuplicateDriverException();
    }

    private static string? Normalize(string? value)
    {
        return string.IsNullOrWhiteSpace(value)
            ? null
            : value.Trim();
    }

    private static void ApplyRequest(
        Driver driver, DriverRequest request)
    {
        driver.FullName = request.FullName.Trim();
        driver.MobileNumber = request.MobileNumber.Trim();
        driver.NationalId = Normalize(request.NationalId);
        driver.Address = Normalize(request.Address);
        driver.EmergencyContact = Normalize(request.EmergencyContact);
        driver.LicenseNumber = request.LicenseNumber.Trim();
        driver.LicenseExpiryDate = request.LicenseExpiryDate;
    }

    private static DriverDto ToDto(Driver driver)
    {
        return new DriverDto
        {
            DriverId = driver.DriverId,
            FullName = driver.FullName,
            MobileNumber = driver.MobileNumber,
            NationalId = driver.NationalId,
            Address = driver.Address,
            EmergencyContact = driver.EmergencyContact,
            LicenseNumber = driver.LicenseNumber,
            LicenseExpiryDate = driver.LicenseExpiryDate,
            IsArchived = driver.IsArchived,
            ArchivedAt = driver.ArchivedAt
        };
    }

    public async Task<bool> SetArchivedAsync(
        int id,
        bool isArchived,
        CancellationToken ct = default)
    {
        await using var transaction =
            await _context.Database.BeginTransactionAsync(
                System.Data.IsolationLevel.Serializable, ct);

        var driver = await _context.Drivers
            .FirstOrDefaultAsync(d => d.DriverId == id, ct);

        if (driver is null)
            return false;

        if (driver.IsArchived == isArchived)
            return true;

        if (isArchived)
        {
            var now = DateTime.Now;
            var today = DateOnly.FromDateTime(now);

            var hasAssignment =
                await _context.Set<DriverAssignment>()
                    .AnyAsync(a =>
                        a.DriverId == id &&
                        (a.EndDateTime == null ||
                         a.EndDateTime >= now), ct);

            var hasAgreement =
                await _context.Set<RentalAgreement>()
                    .AnyAsync(a =>
                        a.Assignment.DriverId == id &&
                        (a.EndDate == null ||
                         a.EndDate >= today), ct);

            if (hasAssignment || hasAgreement)
            {
                throw new InvalidOperationException(
                    "End current or scheduled assignments and agreements before archiving this driver.");
            }
        }

        driver.IsArchived = isArchived;

        driver.ArchivedAt = isArchived
            ? DateTime.UtcNow
            : null;

        await _context.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        return true;
    }
}
