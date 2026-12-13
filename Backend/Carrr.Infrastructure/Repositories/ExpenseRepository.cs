using Carrr.Application.DTOs;
using Carrr.Application.Interfaces;
using Carrr.Infrastructure.Persistence;
using Carrr.Infrastructure.Persistence.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Data.SqlClient;

namespace Carrr.Infrastructure.Repositories;

public sealed class ExpenseRepository : IExpenseRepository
{
    private readonly CarrrDbContext _context;

    public ExpenseRepository(CarrrDbContext context)
    {
        _context = context;
    }

    // =========================
    // QUERY & MAPPING
    // =========================

    private IQueryable<VehicleExpense> Query()
    {
        return _context.VehicleExpenses
            .AsNoTracking()
            .Include(e => e.Vehicle)
            .Include(e => e.VehicleExpensePayments)
            .Include(e => e.VehicleExpenseAllocations)
            .AsSplitQuery();
    }

    private static ExpenseDto Map(VehicleExpense e)
    {
        var totalPaid = e.VehicleExpensePayments
            .Sum(p => p.Amount);

        var totalAllocated = e.VehicleExpenseAllocations
            .Sum(a => a.Amount);

        return new ExpenseDto
        {
            ExpenseId = e.ExpenseId,
            VehicleId = e.VehicleId,
            VehicleName = e.Vehicle.Brand + " " + e.Vehicle.Model,
            ExpenseDate = e.ExpenseDate,
            ExpenseCategory = e.ExpenseCategory,
            Description = e.Description,

            TotalAmount = e.TotalAmount,
            TotalPaid = totalPaid,

            CompanyPaid = e.VehicleExpensePayments
                .Where(p => p.PaidByParty == "Company")
                .Sum(p => p.Amount),

            DriverPaid = e.VehicleExpensePayments
                .Where(p => p.PaidByParty == "Driver")
                .Sum(p => p.Amount),

            OwnerPaid = e.VehicleExpensePayments
                .Where(p => p.PaidByParty == "Owner")
                .Sum(p => p.Amount),

            RemainingAmount = e.TotalAmount - totalPaid,

            TotalAllocated = totalAllocated,
            UnallocatedAmount = e.TotalAmount - totalAllocated,

            Notes = e.Notes,
            CreatedAt = e.CreatedAt,

            Payments = e.VehicleExpensePayments
                .OrderByDescending(p => p.PaymentDateTime)
                .Select(p => new ExpensePaymentDto
                {
                    ExpensePaymentId = p.ExpensePaymentId,
                    ExpenseId = p.ExpenseId,
                    PaymentDateTime = p.PaymentDateTime,
                    PaidByParty = p.PaidByParty,
                    PaidByDriverId = p.PaidByDriverId,
                    PaidByOwnerId = p.PaidByOwnerId,
                    Amount = p.Amount,
                    PaymentMethod = p.PaymentMethod,
                    Notes = p.Notes
                }).ToList(),

            Allocations = e.VehicleExpenseAllocations
                .OrderBy(a => a.ExpenseAllocationId)
                .Select(a => new ExpenseAllocationDto
                {
                    ExpenseAllocationId = a.ExpenseAllocationId,
                    ExpenseId = a.ExpenseId,
                    ResponsibleParty = a.ResponsibleParty,
                    ResponsibleDriverId = a.ResponsibleDriverId,
                    ResponsibleOwnerId = a.ResponsibleOwnerId,
                    Amount = a.Amount,
                    Notes = a.Notes
                }).ToList()
        };
    }

    // =========================
    // READ OPERATIONS
    // =========================

    public async Task<List<ExpenseDto>> GetAllAsync(
        CancellationToken cancellationToken = default)
    {
        var expenses = await Query()
            .OrderByDescending(e => e.ExpenseDate)
            .ThenByDescending(e => e.ExpenseId)
            .ToListAsync(cancellationToken);

        return expenses.Select(Map).ToList();
    }

    public async Task<ExpenseDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken = default)
    {
        var expense = await Query()
            .FirstOrDefaultAsync(
                e => e.ExpenseId == id,
                cancellationToken);

        return expense == null ? null : Map(expense);
    }

    public async Task<List<ExpenseDto>> GetByVehicleIdAsync(
        int vehicleId,
        CancellationToken cancellationToken = default)
    {
        var expenses = await Query()
            .Where(e => e.VehicleId == vehicleId)
            .OrderByDescending(e => e.ExpenseDate)
            .ThenByDescending(e => e.ExpenseId)
            .ToListAsync(cancellationToken);

        return expenses.Select(Map).ToList();
    }

    // =========================
    // VALIDATION
    // =========================

    private static void ValidateAmount(decimal amount)
    {
        if (amount <= 0 ||
            amount > 99999999.99m ||
            decimal.Round(amount, 2) != amount)
        {
            throw new ExpenseException(
                400, "Invalid monetary amount.");
        }
    }

    private static void ValidateExpense(
        ExpenseRequest request)
    {
        if (request.VehicleId <= 0)
            throw new ExpenseException(
                400, "Invalid vehicle ID.");

        if (request.ExpenseDate == default ||
            request.ExpenseDate >
                DateOnly.FromDateTime(DateTime.Today))
        {
            throw new ExpenseException(
                400, "Invalid expense date.");
        }

        if (string.IsNullOrWhiteSpace(
                request.ExpenseCategory) ||
            request.ExpenseCategory.Length > 50)
        {
            throw new ExpenseException(
                400, "Invalid expense category.");
        }

        if (request.Description?.Length > 500 ||
            request.Notes?.Length > 500)
        {
            throw new ExpenseException(
                400, "Text exceeds maximum length.");
        }

        ValidateAmount(request.TotalAmount);
    }

    private async Task ValidateVehicleAsync(
        int vehicleId,
        CancellationToken ct)
    {
        if (!await _context.Vehicles
            .AnyAsync(v => v.VehicleId == vehicleId, ct))
        {
            throw new ExpenseException(
                404, "Vehicle not found.");
        }
    }

    private async Task ValidatePartyAsync(
        string party,
        int? driverId,
        int? ownerId,
        CancellationToken ct)
    {
        switch (party)
        {
            case "Company":

                if (driverId.HasValue || ownerId.HasValue)
                    throw new ExpenseException(
                        400, "Company must not have a driver or owner ID.");

                break;

            case "Driver":

                if (!driverId.HasValue ||
                    driverId.Value <= 0 ||
                    ownerId.HasValue)
                {
                    throw new ExpenseException(
                        400, "A valid driver ID is required.");
                }

                if (!await _context.Drivers.AnyAsync(
                    d => d.DriverId == driverId.Value, ct))
                {
                    throw new ExpenseException(
                        404, "Driver not found.");
                }

                break;

            case "Owner":

                throw new ExpenseException(
                    400, "Owner expense operations are not supported in V1.");

            default:

                throw new ExpenseException(
                    400, "Party must be Company or Driver.");
        }
    }

    private async Task SaveAsync(CancellationToken ct)
    {
        try
        {
            await _context.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex)
            when (ex.InnerException is SqlException sql &&
                  sql.Number is 51021 or 51022 or 51023)
        {
            throw new ExpenseException(
                409, "Expense amount conflicts with existing payments or allocations.");
        }
        catch (DbUpdateException ex)
            when (ex.InnerException is SqlException sql &&
                  sql.Number == 547)
        {
            throw new ExpenseException(
                409, "Expense violates a database constraint.");
        }
    }

    // =========================
    // CREATE EXPENSE
    // =========================

    public async Task<ExpenseDto> CreateAsync(
        ExpenseRequest request,
        CancellationToken cancellationToken = default)
    {
        ValidateExpense(request);

        await ValidateVehicleAsync(
            request.VehicleId, cancellationToken);

        var expense = new VehicleExpense
        {
            VehicleId = request.VehicleId,
            ExpenseDate = request.ExpenseDate,
            ExpenseCategory = request.ExpenseCategory.Trim(),
            Description = request.Description?.Trim(),
            TotalAmount = request.TotalAmount,
            Notes = request.Notes?.Trim()
        };

        _context.VehicleExpenses.Add(expense);

        await SaveAsync(cancellationToken);

        return (await GetByIdAsync(
            expense.ExpenseId, cancellationToken))!;
    }

    // =========================
    // UPDATE EXPENSE
    // =========================

    public async Task<ExpenseDto?> UpdateAsync(
        int id,
        ExpenseRequest request,
        CancellationToken cancellationToken = default)
    {
        ValidateExpense(request);

        var expense = await _context.VehicleExpenses
            .Include(e => e.VehicleExpensePayments)
            .Include(e => e.VehicleExpenseAllocations)
            .FirstOrDefaultAsync(
                e => e.ExpenseId == id,
                cancellationToken);

        if (expense == null)
            return null;

        if (expense.VehicleId != request.VehicleId)
        {
            throw new ExpenseException(
                400, "Changing the vehicle of an existing expense is not supported.");
        }

        var totalPaid = expense.VehicleExpensePayments
            .Sum(p => p.Amount);

        var totalAllocated = expense.VehicleExpenseAllocations
            .Sum(a => a.Amount);

        if (request.TotalAmount < totalPaid ||
            request.TotalAmount < totalAllocated)
        {
            throw new ExpenseException(
                409, "Total amount cannot be less than existing payments or allocations.");
        }

        if (expense.VehicleExpensePayments.Any(p =>
            DateOnly.FromDateTime(p.PaymentDateTime)
                < request.ExpenseDate))
        {
            throw new ExpenseException(
                409, "Expense date cannot be after an existing payment date.");
        }

        expense.ExpenseDate = request.ExpenseDate;
        expense.ExpenseCategory =
            request.ExpenseCategory.Trim();

        expense.Description = request.Description?.Trim();
        expense.TotalAmount = request.TotalAmount;
        expense.Notes = request.Notes?.Trim();

        await SaveAsync(cancellationToken);

        return await GetByIdAsync(id, cancellationToken);
    }

    // =========================
    // ADD PAYMENT
    // =========================

    public async Task<ExpenseDto?> AddPaymentAsync(
        int expenseId,
        ExpensePaymentRequest request,
        CancellationToken cancellationToken = default)
    {
        ValidateAmount(request.Amount);

        if (request.PaymentDateTime == default ||
            request.PaymentDateTime > DateTime.Now)
        {
            throw new ExpenseException(
                400, "Invalid payment date.");
        }

        if (request.PaymentMethod?.Length > 40 ||
            request.Notes?.Length > 500)
        {
            throw new ExpenseException(
                400, "Text exceeds maximum length.");
        }

        var expense = await _context.VehicleExpenses
            .Include(e => e.VehicleExpensePayments)
            .FirstOrDefaultAsync(
                e => e.ExpenseId == expenseId,
                cancellationToken);

        if (expense == null)
            return null;

        if (DateOnly.FromDateTime(request.PaymentDateTime)
            < expense.ExpenseDate)
        {
            throw new ExpenseException(
                400, "Payment date cannot be before expense date.");
        }

        await ValidatePartyAsync(
            request.PaidByParty,
            request.PaidByDriverId,
            request.PaidByOwnerId,
            cancellationToken);

        var totalPaid = expense.VehicleExpensePayments
            .Sum(p => p.Amount);

        if (totalPaid + request.Amount > expense.TotalAmount)
        {
            throw new ExpenseException(
                409, "Payment exceeds the remaining expense amount.");
        }

        var payment = new VehicleExpensePayment
        {
            ExpenseId = expenseId,
            PaymentDateTime = request.PaymentDateTime,
            PaidByParty = request.PaidByParty,
            PaidByDriverId = request.PaidByDriverId,
            PaidByOwnerId = request.PaidByOwnerId,
            Amount = request.Amount,
            PaymentMethod = request.PaymentMethod?.Trim(),
            Notes = request.Notes?.Trim()
        };

        _context.VehicleExpensePayments.Add(payment);

        await SaveAsync(cancellationToken);

        return await GetByIdAsync(
            expenseId, cancellationToken);
    }

    // =========================
    // ADD ALLOCATION
    // =========================

    public async Task<ExpenseDto?> AddAllocationAsync(
        int expenseId,
        ExpenseAllocationRequest request,
        CancellationToken cancellationToken = default)
    {
        ValidateAmount(request.Amount);

        if (request.Notes?.Length > 500)
            throw new ExpenseException(
                400, "Notes exceed maximum length.");

        var expense = await _context.VehicleExpenses
            .Include(e => e.VehicleExpenseAllocations)
            .FirstOrDefaultAsync(
                e => e.ExpenseId == expenseId,
                cancellationToken);

        if (expense == null)
            return null;

        await ValidatePartyAsync(
            request.ResponsibleParty,
            request.ResponsibleDriverId,
            request.ResponsibleOwnerId,
            cancellationToken);

        var totalAllocated = expense.VehicleExpenseAllocations
            .Sum(a => a.Amount);

        if (totalAllocated + request.Amount >
            expense.TotalAmount)
        {
            throw new ExpenseException(
                409, "Allocation exceeds the remaining unallocated amount.");
        }

        var allocation = new VehicleExpenseAllocation
        {
            ExpenseId = expenseId,
            ResponsibleParty = request.ResponsibleParty,
            ResponsibleDriverId = request.ResponsibleDriverId,
            ResponsibleOwnerId = request.ResponsibleOwnerId,
            Amount = request.Amount,
            Notes = request.Notes?.Trim()
        };

        _context.VehicleExpenseAllocations.Add(allocation);

        await SaveAsync(cancellationToken);

        return await GetByIdAsync(
            expenseId, cancellationToken);
    }
}

public sealed class ExpenseException : Exception
{
    public int StatusCode { get; }

    public ExpenseException(int statusCode, string message)
        : base(message)
    {
        StatusCode = statusCode;
    }
}