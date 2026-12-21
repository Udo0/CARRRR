using System.Data;
using Carrr.Application.DTOs;
using Carrr.Application.Interfaces;
using Carrr.Infrastructure.Persistence;
using Carrr.Infrastructure.Persistence.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Data.SqlClient;

namespace Carrr.Infrastructure.Repositories;

public sealed class AgreementRepository : IAgreementRepository
{
    private readonly CarrrDbContext _context;

    private static readonly string[] AllowedDays =
    {
        "Monday", "Tuesday", "Wednesday",
        "Thursday", "Friday", "Saturday",
        "Sunday", "Not Fixed"
    };

    public AgreementRepository(CarrrDbContext context)
    {
        _context = context;
    }

    private IQueryable<AgreementDto> Query()
    {
        return _context.RentalAgreements.AsNoTracking()
            .Select(a => new AgreementDto
            {
                AgreementId = a.AgreementId,
                AssignmentId = a.AssignmentId,
                VehicleId = a.Assignment.VehicleId,
                DriverId = a.Assignment.DriverId,
                DriverName = a.Assignment.Driver.FullName,
                VehicleName = a.Assignment.Vehicle.Brand
                    + " " + a.Assignment.Vehicle.Model,
                DailyRent = a.DailyRent,
                WeeklyOffDay = a.WeeklyOffDay,
                StartDate = a.StartDate,
                EndDate = a.EndDate,
                Notes = a.Notes
            });
    }

    public async Task<IReadOnlyList<AgreementDto>> GetAsync(
        int? assignmentId = null,
        bool activeOnly = false,
        CancellationToken ct = default)
    {
        var query = Query();

        if (assignmentId.HasValue)
            query = query.Where(a =>
                a.AssignmentId == assignmentId.Value);

        if (activeOnly)
        {
            var today = DateOnly.FromDateTime(DateTime.Today);

            query = query.Where(a =>
                a.StartDate <= today &&
                (a.EndDate == null || a.EndDate >= today));
        }

        return await query
            .OrderByDescending(a => a.StartDate)
            .ToListAsync(ct);
    }

    public Task<AgreementDto?> GetByIdAsync(
        int id, CancellationToken ct = default)
    {
        return Query().FirstOrDefaultAsync(
            a => a.AgreementId == id, ct);
    }

    private static void ValidateTerms(
        AgreementTermsRequest request)
    {
        if (!request.StartDate.HasValue)
            throw new AgreementException(
                400, "Start date is required.");

        if (request.DailyRent <= 0 ||
            request.DailyRent > 99999999.99m ||
            decimal.Round(request.DailyRent, 2) != request.DailyRent)
            throw new AgreementException(
                400, "Invalid daily rent.");

        if (!AllowedDays.Contains(request.WeeklyOffDay))
            throw new AgreementException(
                400, "Invalid weekly off day.");

        if (request.StartDate.Value >
            DateOnly.FromDateTime(DateTime.Today))
            throw new AgreementException(
                400, "Future agreements are not supported.");
    }

    private async Task<DriverAssignment> GetAssignmentAsync(
        int id, CancellationToken ct)
    {
        var assignment = await _context.DriverAssignments
            .FirstOrDefaultAsync(a => a.AssignmentId == id, ct);

        return assignment ?? throw new AgreementException(
            404, "Assignment not found.");
    }

    private static void ValidateAssignment(
        DriverAssignment assignment, DateOnly start)
    {
        if (assignment.EndDateTime.HasValue)
            throw new AgreementException(
                409, "Assignment has already been ended.");

        if (start < DateOnly.FromDateTime(
            assignment.StartDateTime))
            throw new AgreementException(
                400, "Agreement starts before assignment.");
    }

    private async Task ValidateArchiveStatusAsync(
        DriverAssignment assignment,
        CancellationToken ct)
    {
        var driverArchived = await _context.Drivers
            .AnyAsync(d =>
                d.DriverId == assignment.DriverId &&
                d.IsArchived, ct);

        if (driverArchived)
            throw new AgreementException(
                409, "Archived drivers cannot receive new agreements.");

        var vehicleArchived = await _context.Vehicles
            .AnyAsync(v =>
                v.VehicleId == assignment.VehicleId &&
                v.IsArchived, ct);

        if (vehicleArchived)
            throw new AgreementException(
                409, "Archived vehicles cannot receive new agreements.");
    }

    private async Task CheckOverlapAsync(
        int assignmentId, DateOnly start,
        int? excludedId, CancellationToken ct)
    {
        var exists = await _context.RentalAgreements
            .AnyAsync(a =>
                a.AssignmentId == assignmentId &&
                (!excludedId.HasValue ||
                 a.AgreementId != excludedId.Value) &&
                (a.EndDate == null || a.EndDate >= start), ct);

        if (exists)
            throw new AgreementException(
                409, "Agreement dates overlap.");
    }

    private static RentalAgreement NewAgreement(
        int assignmentId, AgreementTermsRequest request)
    {
        return new RentalAgreement
        {
            AssignmentId = assignmentId,
            DailyRent = request.DailyRent,
            WeeklyOffDay = request.WeeklyOffDay,
            StartDate = request.StartDate!.Value,
            Notes = string.IsNullOrWhiteSpace(request.Notes)
                ? null : request.Notes.Trim()
        };
    }

    public async Task<AgreementDto> CreateAsync(
        AgreementRequest request,
        CancellationToken ct = default)
    {
        ValidateTerms(request);

        await using var transaction =
            await _context.Database.BeginTransactionAsync(
                IsolationLevel.Serializable, ct);

        var assignment = await GetAssignmentAsync(
            request.AssignmentId, ct);

        var start = request.StartDate!.Value;

        ValidateAssignment(assignment, start);

        await ValidateArchiveStatusAsync(assignment, ct);

        await CheckOverlapAsync(
            request.AssignmentId, start, null, ct);

        var agreement = NewAgreement(
            request.AssignmentId, request);

        _context.RentalAgreements.Add(agreement);

        await SaveAsync(ct);

        var result = await Query().SingleAsync(
            a => a.AgreementId == agreement.AgreementId, ct);

        await transaction.CommitAsync(ct);

        return result;
    }

    private async Task<RentalAgreement> GetOpenAgreementAsync(
        int id, CancellationToken ct)
    {
        var agreement = await _context.RentalAgreements
            .FirstOrDefaultAsync(a => a.AgreementId == id, ct);

        if (agreement is null)
            throw new AgreementException(
                404, "Agreement not found.");

        if (agreement.EndDate.HasValue)
            throw new AgreementException(
                409, "Agreement already ended.");

        return agreement;
    }

    private async Task ValidateEndAsync(
        RentalAgreement agreement,
        DateOnly end,
        CancellationToken ct)
    {
        if (end < agreement.StartDate)
            throw new AgreementException(
                400, "Invalid end date.");

        if (end > DateOnly.FromDateTime(DateTime.Today))
            throw new AgreementException(
                400, "Future end dates are not supported.");

        var assignment = await GetAssignmentAsync(
            agreement.AssignmentId, ct);

        if (assignment.EndDateTime.HasValue &&
            end > DateOnly.FromDateTime(
                assignment.EndDateTime.Value))
            throw new AgreementException(
                409, "End date exceeds assignment.");

        var hasLaterRecords = await _context.VehicleDailyRecords
            .AnyAsync(r =>
                r.AgreementId == agreement.AgreementId &&
                r.RecordDate > end, ct);

        if (hasLaterRecords)
            throw new AgreementException(
                409, "Existing daily records prevent this change.");
    }

    public async Task<AgreementDto> EndAsync(
        int id, EndAgreementRequest request,
        CancellationToken ct = default)
    {
        if (!request.EndDate.HasValue)
            throw new AgreementException(
                400, "End date is required.");

        await using var transaction =
            await _context.Database.BeginTransactionAsync(
                IsolationLevel.Serializable, ct);

        var agreement = await GetOpenAgreementAsync(id, ct);

        await ValidateEndAsync(
            agreement, request.EndDate.Value, ct);

        agreement.EndDate = request.EndDate.Value;

        await SaveAsync(ct);

        var result = await Query().SingleAsync(
            a => a.AgreementId == id, ct);

        await transaction.CommitAsync(ct);

        return result;
    }

    public async Task<AgreementDto> RenewAsync(
        int id, AgreementTermsRequest request,
        CancellationToken ct = default)
    {
        ValidateTerms(request);

        await using var transaction =
            await _context.Database.BeginTransactionAsync(
                IsolationLevel.Serializable, ct);

        var oldAgreement = await GetOpenAgreementAsync(id, ct);

        var start = request.StartDate!.Value;

        if (start <= oldAgreement.StartDate)
            throw new AgreementException(
                400, "New agreement must start after old agreement.");

        var assignment = await GetAssignmentAsync(
            oldAgreement.AssignmentId, ct);

        ValidateAssignment(assignment, start);

        await ValidateArchiveStatusAsync(assignment, ct);

        var oldEnd = start.AddDays(-1);

        await ValidateEndAsync(oldAgreement, oldEnd, ct);

        await CheckOverlapAsync(
            oldAgreement.AssignmentId, start, id, ct);

        oldAgreement.EndDate = oldEnd;

        await SaveAsync(ct);

        var newAgreement = NewAgreement(
            oldAgreement.AssignmentId, request);

        _context.RentalAgreements.Add(newAgreement);

        await SaveAsync(ct);

        var result = await Query().SingleAsync(
            a => a.AgreementId == newAgreement.AgreementId, ct);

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
                  or 51003 or 51004 or 51041 or 1205)
        {
            throw new AgreementException(
                409, "Agreement conflicts with database records.");
        }
    }
}
