
using Carrr.Application.DTOs;
using Carrr.Application.Interfaces;
using Carrr.Infrastructure.Persistence;
using Carrr.Infrastructure.Persistence.Models;
using Microsoft.EntityFrameworkCore;

namespace Carrr.Infrastructure.Repositories;

public class DebtRepository : IDebtRepository
{
    private readonly CarrrDbContext _context;

    public DebtRepository(CarrrDbContext context)
    {
        _context = context;
    }

    public async Task<List<DriverDebtDto>> GetAllAsync()
    {
        return await _context.VwDriverManualBalances
            .AsNoTracking()
            .OrderByDescending(x => x.ManualBalance)
            .Select(x => new DriverDebtDto
            {
                DriverId = x.DriverId,
                FullName = x.FullName,
                Balance = x.ManualBalance ?? 0
            })
            .ToListAsync();
    }

    public async Task<DriverDebtDto?> GetByDriverIdAsync(
        int driverId)
    {
        return await _context.VwDriverManualBalances
            .AsNoTracking()
            .Where(x => x.DriverId == driverId)
            .Select(x => new DriverDebtDto
            {
                DriverId = x.DriverId,
                FullName = x.FullName,
                Balance = x.ManualBalance ?? 0
            })
            .FirstOrDefaultAsync();
    }

    public async Task<List<DebtTransactionDto>>
        GetTransactionsAsync(int driverId)
    {
        return await _context.DriverManualTransactions
            .AsNoTracking()
            .Where(x => x.DriverId == driverId)
            .OrderByDescending(x => x.TransactionDate)
            .ThenByDescending(x => x.TransactionId)
            .Select(x => new DebtTransactionDto
            {
                TransactionId = x.TransactionId,
                DriverId = x.DriverId,
                TransactionDate = x.TransactionDate,
                TransactionType = x.TransactionType,
                Amount = x.Amount,
                Reason = x.Reason,
                Notes = x.Notes,
                SourceType = x.SourceType,
                SourceDailyRecordId = x.SourceDailyRecordId,
                CreatedAt = x.CreatedAt
            })
            .ToListAsync();
    }

    public async Task<DebtTransactionDto>
        CreateTransactionAsync(
            CreateDebtTransactionRequest request)
    {
        var driverExists = await _context.Drivers
            .AnyAsync(x => x.DriverId == request.DriverId);

        if (!driverExists)
            throw new KeyNotFoundException("Driver not found.");

        var type = request.TransactionType?.Trim();

        if (type != "DriverOwesCompany" &&
            type != "CompanyOwesDriver")
        {
            throw new ArgumentException(
                "Invalid transaction type.");
        }

        if (request.Amount <= 0 ||
            request.Amount > 99999999.99m ||
            decimal.Round(request.Amount, 2) != request.Amount)
        {
            throw new ArgumentException(
                "Invalid transaction amount.");
        }

        if (request.TransactionDate == default ||
            request.TransactionDate >
                DateOnly.FromDateTime(DateTime.Today))
        {
            throw new ArgumentException(
                "Invalid transaction date.");
        }

        if (string.IsNullOrWhiteSpace(request.Reason) ||
            request.Reason.Trim().Length > 200)
        {
            throw new ArgumentException(
                "Reason is required, maximum 200 characters.");
        }

        if (request.Notes?.Length > 1000)
        {
            throw new ArgumentException(
                "Notes cannot exceed 1000 characters.");
        }

        var transaction = new DriverManualTransaction
        {
            DriverId = request.DriverId,
            TransactionDate = request.TransactionDate,
            TransactionType = type,
            Amount = request.Amount,
            Reason = request.Reason.Trim(),
            Notes = request.Notes?.Trim(),
            SourceType = null,
            SourceDailyRecordId = null
        };

        _context.DriverManualTransactions.Add(transaction);

        await _context.SaveChangesAsync();

        return new DebtTransactionDto
        {
            TransactionId = transaction.TransactionId,
            DriverId = transaction.DriverId,
            TransactionDate = transaction.TransactionDate,
            TransactionType = transaction.TransactionType,
            Amount = transaction.Amount,
            Reason = transaction.Reason,
            Notes = transaction.Notes,
            SourceType = transaction.SourceType,
            SourceDailyRecordId = transaction.SourceDailyRecordId,
            CreatedAt = transaction.CreatedAt
        };
    }
}

