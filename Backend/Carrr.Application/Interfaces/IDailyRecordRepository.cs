using Carrr.Application.DTOs;

namespace Carrr.Application.Interfaces;

public interface IDailyRecordRepository
{
    Task<IReadOnlyList<DailyRecordDto>> GetAsync(
        int? vehicleId = null,
        int? driverId = null,
        DateOnly? from = null,
        DateOnly? to = null,
        CancellationToken ct = default);

    Task<DailyRecordDto?> GetByIdAsync(
        int id,
        CancellationToken ct = default);

    Task<DailyRecordDto> CreateAsync(
        DailyRecordRequest request,
        CancellationToken ct = default);

    Task<DailyRecordDto> UpdateAsync(
        int id,
        DailyRecordRequest request,
        CancellationToken ct = default);
}