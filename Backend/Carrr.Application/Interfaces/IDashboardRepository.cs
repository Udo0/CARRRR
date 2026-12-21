using Carrr.Application.DTOs;

namespace Carrr.Application.Interfaces;

public interface IDashboardRepository
{
    Task<DashboardDto> GetMonthlyAsync(
        DateOnly monthStart,
        CancellationToken ct = default);
}