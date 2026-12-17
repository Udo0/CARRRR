using Carrr.Application.DTOs;

namespace Carrr.Application.Interfaces;

public interface IDebtRepository
{
    Task<List<DriverDebtDto>> GetAllAsync();

    Task<DriverDebtDto?> GetByDriverIdAsync(
        int driverId);

    Task<List<DebtTransactionDto>> GetTransactionsAsync(
        int driverId);

    Task<DebtTransactionDto> CreateTransactionAsync(
        CreateDebtTransactionRequest request);

    Task<DebtSettlementResultDto> CreateSettlementAsync(
        CreateDebtSettlementRequest request);
}