using System.Data;
using Carrr.Application.DTOs;
using Carrr.Application.Interfaces;
using Carrr.Infrastructure.Persistence;
using Carrr.Infrastructure.Persistence.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Data.SqlClient;

namespace Carrr.Infrastructure.Repositories;

public sealed class AssignmentRepository : IAssignmentRepository
{
    private readonly CarrrDbContext _context;

    public AssignmentRepository(CarrrDbContext context)
    {
        _context = context;
    }

    private IQueryable<AssignmentDto> Query()
    {
        return _context.DriverAssignments.AsNoTracking()
            .Select(a => new AssignmentDto
            {
                AssignmentId = a.AssignmentId,
                VehicleId = a.VehicleId,
                DriverId = a.DriverId,
                DriverName = a.Driver.FullName,
                VehicleName = a.Vehicle.Brand + " " + a.Vehicle.Model,
                StartDateTime = a.StartDateTime,
                EndDateTime = a.EndDateTime
            });
    }

    public async Task<IReadOnlyList<AssignmentDto>> GetAsync(
        int? vehicleId = null,
        int? driverId = null,
        bool activeOnly = false,
        CancellationToken ct = default)
    {
        var query = Query();

        if (vehicleId.HasValue)
            query = query.Where(a => a.VehicleId == vehicleId);

        if (driverId.HasValue)
            query = query.Where(a => a.DriverId == driverId);

        if (activeOnly)
        {
            var now = DateTime.Now;

            query = query.Where(a =>
                a.StartDateTime <= now &&
                (a.EndDateTime == null || a.EndDateTime >= now));
        }

        return await query
            .OrderByDescending(a => a.StartDateTime)
            .ToListAsync(ct);
    }

    public async Task<AssignmentDto> CreateAsync(
        AssignmentRequest request,
        CancellationToken ct = default)
    {
        if (!request.StartDateTime.HasValue)
            throw new AssignmentException(400, "Start date is required.");

        var start = request.StartDateTime.Value.Date;

        if (start > DateTime.Today)
            throw new AssignmentException(400, "Future assignments are not supported.");

        await using var transaction =
            await _context.Database.BeginTransactionAsync(
                IsolationLevel.Serializable, ct);

        var vehicle = await _context.Vehicles
            .AsNoTracking()
            .FirstOrDefaultAsync(
                v => v.VehicleId == request.VehicleId, ct);

        if (vehicle is null)
            throw new AssignmentException(404, "Vehicle not found.");

        if (vehicle.IsArchived)
            throw new AssignmentException(
                409, "Archived vehicles cannot receive new assignments.");

        var driver = await _context.Drivers
            .AsNoTracking()
            .FirstOrDefaultAsync(
                d => d.DriverId == request.DriverId, ct);

        if (driver is null)
            throw new AssignmentException(404, "Driver not found.");

        if (driver.IsArchived)
            throw new AssignmentException(
                409, "Archived drivers cannot receive new assignments.");

        var vehicleConflict = await _context.DriverAssignments
            .AnyAsync(a =>
                a.VehicleId == request.VehicleId &&
                (a.EndDateTime == null ||
                 a.EndDateTime.Value.Date >= start), ct);

        if (vehicleConflict)
            throw new AssignmentException(
                409, "Vehicle assignment dates overlap.");

        var driverConflict = await _context.DriverAssignments
            .AnyAsync(a =>
                a.DriverId == request.DriverId &&
                (a.EndDateTime == null ||
                 a.EndDateTime.Value.Date >= start), ct);

        if (driverConflict)
            throw new AssignmentException(
                409, "Driver assignment dates overlap.");

        var assignment = new DriverAssignment
        {
            VehicleId = request.VehicleId,
            DriverId = request.DriverId,
            StartDateTime = start
        };

        _context.DriverAssignments.Add(assignment);

        await SaveAsync(ct);

        var result = await Query().SingleAsync(
            a => a.AssignmentId == assignment.AssignmentId, ct);

        await transaction.CommitAsync(ct);

        return result;
    }

    public async Task<AssignmentDto> EndAsync(
        int id,
        EndAssignmentRequest request,
        CancellationToken ct = default)
    {
        if (!request.EndDateTime.HasValue)
            throw new AssignmentException(400, "End date is required.");

        var end = request.EndDateTime.Value.Date;

        if (end > DateTime.Today)
            throw new AssignmentException(400, "Future end dates are not supported.");

        await using var transaction =
            await _context.Database.BeginTransactionAsync(
                IsolationLevel.Serializable, ct);

        var assignment = await _context.DriverAssignments
            .FirstOrDefaultAsync(a => a.AssignmentId == id, ct);

        if (assignment is null)
            throw new AssignmentException(404, "Assignment not found.");

        if (assignment.EndDateTime.HasValue)
            throw new AssignmentException(409, "Assignment already ended.");

        if (end < assignment.StartDateTime.Date)
            throw new AssignmentException(400, "Invalid end date.");

        var endDate = DateOnly.FromDateTime(end);

        var conflictingAgreement = await _context.RentalAgreements
            .AnyAsync(a =>
                a.AssignmentId == id &&
                (a.StartDate > endDate ||
                 a.EndDate == null ||
                 a.EndDate > endDate), ct);

        if (conflictingAgreement)
            throw new AssignmentException(
                409,
                "Close related rental agreements before ending the assignment.");

        assignment.EndDateTime = end.AddDays(1).AddTicks(-1);

        await SaveAsync(ct);

        var result = await Query().SingleAsync(
            a => a.AssignmentId == id, ct);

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
                  or 51003 or 51004 or 51040 or 1205)
        {
            throw new AssignmentException(
                409, "Assignment conflicts with existing database records.");
        }
    }
}
