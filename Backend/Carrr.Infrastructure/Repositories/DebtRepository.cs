using Carrr.Application.Exceptions;

using Carrr.Application.DTOs;
using Carrr.Application.Interfaces;
using Carrr.Infrastructure.Persistence;
using Carrr.Infrastructure.Persistence.Models;
using Microsoft.EntityFrameworkCore;
using System.Data;
using Microsoft.Data.SqlClient;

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
                CreatedAt = x.CreatedAt,
                RequestId = x.RequestId,
                OperationType = x.OperationType,
                PaymentMethod = x.PaymentMethod
            })
            .ToListAsync();
    }

public async Task<DebtTransactionDto> CreateTransactionAsync(
    CreateDebtTransactionRequest request)
{
    if (request.DriverId <= 0)
        throw new ArgumentException("Invalid driver ID.");

    var transactionType = request.TransactionType?.Trim();
    var reason = request.Reason?.Trim();
    var notes = request.Notes?.Trim();

    if (transactionType != "DriverOwesCompany" &&
        transactionType != "CompanyOwesDriver")
    {
        throw new ArgumentException("Invalid transaction type.");
    }

    if (request.Amount <= 0 ||
        request.Amount > 99999999.99m ||
        decimal.Round(request.Amount, 2) != request.Amount)
    {
        throw new ArgumentException("Invalid transaction amount.");
    }

    if (request.TransactionDate == default ||
        request.TransactionDate >
            DateOnly.FromDateTime(DateTime.Today))
    {
        throw new ArgumentException("Invalid transaction date.");
    }

    if (string.IsNullOrWhiteSpace(reason) ||
        reason.Length > 200)
    {
        throw new ArgumentException(
            "Reason is required and cannot exceed 200 characters.");
    }

    if (notes?.Length > 1000)
        throw new ArgumentException(
            "Notes cannot exceed 1000 characters.");

    await using var dbTransaction =
        await _context.Database.BeginTransactionAsync(
            IsolationLevel.Serializable);

    var requestId = request.RequestId == Guid.Empty
        ? (Guid?)null
        : request.RequestId;

    if (requestId.HasValue)
    {
        var existing = await _context.DriverManualTransactions
            .AsNoTracking()
            .SingleOrDefaultAsync(
                x => x.RequestId == requestId.Value);

        if (existing != null)
        {
            if (existing.DriverId != request.DriverId ||
                existing.OperationType != "ManualAdjustment" ||
                existing.TransactionType != transactionType ||
                existing.Amount != request.Amount ||
                existing.TransactionDate != request.TransactionDate ||
                existing.Reason != reason ||
                existing.Notes != notes)
            {
                throw new DebtConflictException("DEBT_REQUEST_ID_MISMATCH", "Request ID was already used for a different transaction.");
            }

            await dbTransaction.CommitAsync();

            return MapTransaction(existing);
        }
    }

    var driverExists = await _context.Drivers
        .AnyAsync(x => x.DriverId == request.DriverId);

    if (!driverExists)
        throw new KeyNotFoundException("Driver not found.");

    var transaction = new DriverManualTransaction
    {
        DriverId = request.DriverId,
        TransactionDate = request.TransactionDate,
        TransactionType = transactionType,
        Amount = request.Amount,
        Reason = reason,
        Notes = notes,
        RequestId = requestId,
        OperationType = requestId.HasValue
            ? "ManualAdjustment"
            : null,
        PaymentMethod = null,
        SourceType = null,
        SourceDailyRecordId = null
    };

    _context.DriverManualTransactions.Add(transaction);

    await _context.SaveChangesAsync();

    await dbTransaction.CommitAsync();

    return MapTransaction(transaction);
}

    public async Task<DebtSettlementResultDto>
    CreateSettlementAsync(CreateDebtSettlementRequest request)
{
    if (request.RequestId == Guid.Empty)
        throw new ArgumentException("Request ID is required.");

    if (request.DriverId <= 0)
        throw new ArgumentException("Invalid driver ID.");

    var settlementType = request.SettlementType?.Trim();
    var paymentMethod = request.PaymentMethod?.Trim();
    var notes = request.Notes?.Trim();

    if (settlementType != "DriverSettlement" &&
        settlementType != "CompanySettlement")
    {
        throw new ArgumentException("Invalid settlement type.");
    }

    if (paymentMethod != "Cash" &&
        paymentMethod != "InstaPay" &&
        paymentMethod != "Wallet")
    {
        throw new ArgumentException("Invalid payment method.");
    }

    if (request.Amount <= 0 ||
        request.Amount > 99999999.99m ||
        decimal.Round(request.Amount, 2) != request.Amount)
    {
        throw new ArgumentException("Invalid settlement amount.");
    }

    if (request.TransactionDate == default ||
        request.TransactionDate >
            DateOnly.FromDateTime(DateTime.Today))
    {
        throw new ArgumentException("Invalid transaction date.");
    }

    if (notes?.Length > 1000)
        throw new ArgumentException(
            "Notes cannot exceed 1000 characters.");

    await using var dbTransaction =
        await _context.Database.BeginTransactionAsync(
            IsolationLevel.Serializable);

    var existing = await _context.DriverManualTransactions
        .AsNoTracking()
        .SingleOrDefaultAsync(
            x => x.RequestId == request.RequestId);

    if (existing != null)
    {
        if (existing.DriverId != request.DriverId ||
            existing.OperationType != settlementType ||
            existing.Amount != request.Amount ||
            existing.TransactionDate != request.TransactionDate ||
            existing.PaymentMethod != paymentMethod ||
            existing.Notes != notes)
        {
            throw new DebtConflictException("DEBT_REQUEST_ID_MISMATCH", "Request ID was already used for a different transaction.");
        }

        var replayBalance = await GetByDriverIdAsync(
            request.DriverId);

        await dbTransaction.CommitAsync();

        return new DebtSettlementResultDto
        {
            Transaction = MapTransaction(existing),
            CurrentBalance = replayBalance?.Balance ?? 0,
            IsReplay = true
        };
    }

    var driver = await GetByDriverIdAsync(request.DriverId);

    if (driver == null)
        throw new KeyNotFoundException("Driver not found.");

    var balance = driver.Balance;

    if (settlementType == "DriverSettlement")
    {
        if (balance <= 0)
            throw new DebtConflictException("DEBT_SETTLEMENT_REJECTED", "Driver has no outstanding debt.");

        if (request.Amount > balance)
            throw new DebtConflictException("DEBT_SETTLEMENT_REJECTED", "Settlement exceeds outstanding debt.");
    }
    else
    {
        if (balance >= 0)
            throw new DebtConflictException("DEBT_SETTLEMENT_REJECTED", "Company has no outstanding liability.");

        if (request.Amount > Math.Abs(balance))
            throw new DebtConflictException("DEBT_SETTLEMENT_REJECTED", "Settlement exceeds outstanding liability.");
    }

    var transaction = new DriverManualTransaction
    {
        RequestId = request.RequestId,
        DriverId = request.DriverId,
        TransactionDate = request.TransactionDate,

        TransactionType =
            settlementType == "DriverSettlement"
                ? "CompanyOwesDriver"
                : "DriverOwesCompany",

        OperationType = settlementType,
        Amount = request.Amount,
        PaymentMethod = paymentMethod,

        Reason =
            settlementType == "DriverSettlement"
                ? "Driver debt settlement"
                : "Company liability settlement",

        Notes = notes,
        SourceType = null,
        SourceDailyRecordId = null
    };

    _context.DriverManualTransactions.Add(transaction);

    await _context.SaveChangesAsync();

    var updatedBalance = await GetByDriverIdAsync(
        request.DriverId);

    await dbTransaction.CommitAsync();

    return new DebtSettlementResultDto
    {
        Transaction = MapTransaction(transaction),
        CurrentBalance = updatedBalance!.Balance,
        IsReplay = false
    };
}

private static DebtTransactionDto MapTransaction(
    DriverManualTransaction transaction)
{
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
        CreatedAt = transaction.CreatedAt,
        RequestId = transaction.RequestId,
        OperationType = transaction.OperationType,
        PaymentMethod = transaction.PaymentMethod
    };
}
}

