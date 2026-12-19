using Carrr.Application.DTOs;

namespace Carrr.Application.Interfaces;

public interface IReportingRepository
{
    Task<FleetFinancialReportDto> GetFleetFinancialReportAsync(
        int year,
        int month,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<DriverFinancialReportDto>>
        GetDriverFinancialReportsAsync(
            int year,
            int month,
            CancellationToken cancellationToken = default);

    Task<IReadOnlyList<VehicleFinancialReportDto>>
        GetVehicleFinancialReportsAsync(
            int year,
            int month,
            CancellationToken cancellationToken = default);

    Task<MaintenanceReportDto> GetMaintenanceReportAsync(
        int year,
        int month,
        int? vehicleId = null,
        CancellationToken cancellationToken = default);

    Task<PeriodFleetReportDto> GetPeriodFleetReportAsync(
        string periodType,
        DateOnly referenceDate,
        CancellationToken cancellationToken = default);

    Task<DriverPeriodReportingDto> GetPeriodDriverReportAsync(
        int driverId,
        string periodType,
        DateOnly referenceDate,
        CancellationToken cancellationToken = default);
}
