using Carrr.Application.DTOs;

namespace Carrr.Application.Interfaces;

public interface IRevenueForecastRepository
{
    Task<RevenueForecastDto> GetForecastAsync(
        int year,
        int month,
        CancellationToken ct = default);
}