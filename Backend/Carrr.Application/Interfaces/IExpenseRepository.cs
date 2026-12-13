using Carrr.Application.DTOs;

namespace Carrr.Application.Interfaces;

public interface IExpenseRepository
{
    Task<List<ExpenseDto>> GetAllAsync(
        CancellationToken cancellationToken = default);

    Task<ExpenseDto?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken = default);

    Task<List<ExpenseDto>> GetByVehicleIdAsync(
        int vehicleId,
        CancellationToken cancellationToken = default);

    Task<ExpenseDto> CreateAsync(
        ExpenseRequest request,
        CancellationToken cancellationToken = default);

    Task<ExpenseDto?> UpdateAsync(
        int id,
        ExpenseRequest request,
        CancellationToken cancellationToken = default);

    Task<ExpenseDto?> AddPaymentAsync(
        int expenseId,
        ExpensePaymentRequest request,
        CancellationToken cancellationToken = default);

    Task<ExpenseDto?> AddAllocationAsync(
        int expenseId,
        ExpenseAllocationRequest request,
        CancellationToken cancellationToken = default);
}