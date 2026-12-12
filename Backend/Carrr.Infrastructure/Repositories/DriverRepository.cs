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
                LicenseNumber = d.LicenseNumber,
                LicenseExpiryDate = d.LicenseExpiryDate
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
            LicenseNumber = driver.LicenseNumber,
            LicenseExpiryDate = driver.LicenseExpiryDate
        };
    }
}
