using Carrr.Application.DTOs;

namespace Carrr.Application.Interfaces;

public interface IOperationsDashboardRepository
{
    Task<IReadOnlyList<VehicleStatusDto>> GetVehicleStatusAsync(
        CancellationToken ct = default);

    Task<IReadOnlyList<WeeklyAttendanceDto>> GetAttendanceAsync(
        DateOnly from,
        DateOnly to,
        CancellationToken ct = default);
}