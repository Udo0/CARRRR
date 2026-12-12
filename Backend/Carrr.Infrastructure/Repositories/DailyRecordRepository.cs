
using System.Data;
using Carrr.Application.DTOs;
using Carrr.Application.Interfaces;
using Carrr.Infrastructure.Persistence;
using Carrr.Infrastructure.Persistence.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Data.SqlClient;

namespace Carrr.Infrastructure.Repositories;

public sealed class DailyRecordRepository : IDailyRecordRepository
{
    private readonly CarrrDbContext _context;

    private static readonly string[] AllowedStatuses =
    {
        "Working Day",
        "Off Day",
        "Maintenance Day",
        "Absent"
    };

    public DailyRecordRepository(CarrrDbContext context)
    {
        _context = context;
    }

    private IQueryable<DailyRecordDto> Query()
    {
        return _context.VehicleDailyRecords
            .AsNoTracking()
            .Select(r => new DailyRecordDto
            {
                DailyRecordId = r.DailyRecordId,
                VehicleId = r.VehicleId,
                AgreementId = r.AgreementId,

                DriverId = r.Agreement == null
                    ? null
                    : (int?)r.Agreement.Assignment.DriverId,

                DriverName = r.Agreement == null
                    ? null
                    : r.Agreement.Assignment.Driver.FullName,

                VehicleName = r.Vehicle.Brand
                    + " " + r.Vehicle.Model,

                RecordDate = r.RecordDate,
                DayStatus = r.DayStatus,

                AgreementRate = r.Agreement == null
                    ? null
                    : (decimal?)r.Agreement.DailyRent,

                RentDue = r.RentDue,
                AmountPaid = r.AmountPaid,
                RentResponsibility = r.RentResponsibility,
                Notes = r.Notes,
                CreatedAt = r.CreatedAt
            });
    }

    public async Task<IReadOnlyList<DailyRecordDto>> GetAsync(
        int? vehicleId = null,
        int? driverId = null,
        DateOnly? from = null,
        DateOnly? to = null,
        CancellationToken ct = default)
    {
        if (from.HasValue && to.HasValue &&
            from.Value > to.Value)
        {
            throw new DailyRecordException(
                400, "Invalid date range.");
        }

        var query = Query();

        if (vehicleId.HasValue)
            query = query.Where(r =>
                r.VehicleId == vehicleId.Value);

        if (driverId.HasValue)
            query = query.Where(r =>
                r.DriverId == driverId.Value);

        if (from.HasValue)
            query = query.Where(r =>
                r.RecordDate >= from.Value);

        if (to.HasValue)
            query = query.Where(r =>
                r.RecordDate <= to.Value);

        return await query
            .OrderByDescending(r => r.RecordDate)
            .ThenBy(r => r.VehicleId)
            .ToListAsync(ct);
    }

    public Task<DailyRecordDto?> GetByIdAsync(
        int id,
        CancellationToken ct = default)
    {
        return Query().FirstOrDefaultAsync(
            r => r.DailyRecordId == id, ct);
    }

    private static void ValidateRequest(
        DailyRecordRequest request)
    {
        if (request.VehicleId <= 0)
            throw new DailyRecordException(
                400, "Invalid vehicle ID.");

        if (!request.RecordDate.HasValue)
            throw new DailyRecordException(
                400, "Record date is required.");

        if (request.RecordDate.Value >
            DateOnly.FromDateTime(DateTime.Today))
            throw new DailyRecordException(
                400, "Future records are not supported.");

        if (!AllowedStatuses.Contains(request.DayStatus))
            throw new DailyRecordException(
                400, "Invalid day status.");

        if (request.RentResponsibility != "Driver" &&
            request.RentResponsibility != "Company")
            throw new DailyRecordException(
                400, "Invalid rent responsibility.");

        if (!request.AmountPaid.HasValue)
            throw new DailyRecordException(
                400, "Amount paid is required.");

        ValidateAmount(request.AmountPaid.Value);

        if (request.RentDue.HasValue)
            ValidateAmount(request.RentDue.Value);

        if (request.Notes?.Length > 250)
            throw new DailyRecordException(
                400, "Notes exceed maximum length.");
    }

    private static void ValidateAmount(decimal amount)
    {
        if (amount < 0 ||
            amount > 99999999.99m ||
            decimal.Round(amount, 2) != amount)
        {
            throw new DailyRecordException(
                400, "Invalid monetary amount.");
        }
    }

    private async Task<RentalAgreement> ResolveAgreementAsync(
        int vehicleId,
        DateOnly date,
        CancellationToken ct)
    {
        var vehicleExists = await _context.Vehicles
            .AnyAsync(v => v.VehicleId == vehicleId, ct);

        if (!vehicleExists)
            throw new DailyRecordException(
                404, "Vehicle not found.");

        var dayStart = date.ToDateTime(TimeOnly.MinValue);
        var dayEnd = date.ToDateTime(TimeOnly.MaxValue);

        var agreements = await _context.RentalAgreements
            .Where(a =>
                a.Assignment.VehicleId == vehicleId &&
                a.StartDate <= date &&
                (a.EndDate == null || a.EndDate >= date) &&
                a.Assignment.StartDateTime <= dayEnd &&
                (a.Assignment.EndDateTime == null ||
                 a.Assignment.EndDateTime >= dayStart))
            .Take(2)
            .ToListAsync(ct);

        if (agreements.Count == 0)
            throw new DailyRecordException(
                409, "No valid rental agreement for this date.");

        if (agreements.Count > 1)
            throw new DailyRecordException(
                409, "Multiple rental agreements found.");

        return agreements[0];
    }

    private static void ApplyValues(
        VehicleDailyRecord record,
        DailyRecordRequest request,
        RentalAgreement agreement)
    {
        decimal due = request.RentDue
            ?? (request.DayStatus == "Off Day"
                ? 0m
                : agreement.DailyRent);

        decimal paid = request.AmountPaid!.Value;

        ValidateAmount(due);

        if (paid > due)
            throw new DailyRecordException(
                400, "Amount paid cannot exceed rent due.");

        record.VehicleId = request.VehicleId;
        record.AgreementId = agreement.AgreementId;
        record.RecordDate = request.RecordDate!.Value;
        record.DayStatus = request.DayStatus;
        record.RentDue = due;
        record.AmountPaid = paid;
        record.RentResponsibility =
            request.RentResponsibility;

        record.Notes =
            string.IsNullOrWhiteSpace(request.Notes)
                ? null
                : request.Notes.Trim();
    }

    public async Task<DailyRecordDto> CreateAsync(
        DailyRecordRequest request,
        CancellationToken ct = default)
    {
        ValidateRequest(request);

        await using var transaction =
            await _context.Database.BeginTransactionAsync(
                IsolationLevel.Serializable, ct);

        var date = request.RecordDate!.Value;

        var exists = await _context.VehicleDailyRecords
            .AnyAsync(r =>
                r.VehicleId == request.VehicleId &&
                r.RecordDate == date, ct);

        if (exists)
            throw new DailyRecordException(
                409, "Daily record already exists.");

        var agreement = await ResolveAgreementAsync(
            request.VehicleId, date, ct);

        var record = new VehicleDailyRecord();

        ApplyValues(record, request, agreement);

        _context.VehicleDailyRecords.Add(record);

        await SaveAsync(ct);

        var result = await Query().SingleAsync(
            r => r.DailyRecordId == record.DailyRecordId,
            ct);

        await transaction.CommitAsync(ct);

        return result;
    }

    public async Task<DailyRecordDto> UpdateAsync(
        int id,
        DailyRecordRequest request,
        CancellationToken ct = default)
    {
        ValidateRequest(request);

        await using var transaction =
            await _context.Database.BeginTransactionAsync(
                IsolationLevel.Serializable, ct);

        var record = await _context.VehicleDailyRecords
            .FirstOrDefaultAsync(
                r => r.DailyRecordId == id, ct);

        if (record is null)
            throw new DailyRecordException(
                404, "Daily record not found.");

        if (record.VehicleId != request.VehicleId ||
            record.RecordDate != request.RecordDate!.Value)
        {
            throw new DailyRecordException(
                400, "Vehicle and record date cannot be changed.");
        }

        var agreement = await ResolveAgreementAsync(
            record.VehicleId, record.RecordDate, ct);

        if (record.AgreementId != agreement.AgreementId)
            throw new DailyRecordException(
                409, "Original agreement does not match.");

        request.RentDue ??= record.RentDue;

        ApplyValues(record, request, agreement);

        await SaveAsync(ct);

        var result = await Query().SingleAsync(
            r => r.DailyRecordId == id, ct);

        await transaction.CommitAsync(ct);

        return result;
    }

    private async Task SaveAsync(CancellationToken ct)
    {
        try
        {
            await _context.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex)
            when (ex.InnerException is SqlException sql &&
                  sql.Number is 2601 or 2627 or 547
                  or 51001 or 51002 or 51011 or 51012
                  or 1205)
        {
            throw new DailyRecordException(
                409, "Daily record conflicts with database rules.");
        }
    }
}
