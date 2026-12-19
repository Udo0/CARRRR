using Carrr.Application.Services;
using Carrr.Application.DTOs;
using Carrr.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Carrr.API.Controllers;

[ApiController]
[Authorize(Roles = "Owner")]
[Route("api/reports")]
public sealed class ReportsController : ControllerBase
{
    private readonly IReportingRepository _repository;

    public ReportsController(IReportingRepository repository)
    {
        _repository = repository;
    }

    private static DateOnly GetToday()
    {
        var zone = TimeZoneInfo.FindSystemTimeZoneById(
            "Egypt Standard Time");

        return DateOnly.FromDateTime(
            TimeZoneInfo.ConvertTimeFromUtc(
                DateTime.UtcNow, zone));
    }

    [HttpGet("fleet")]
    public async Task<ActionResult<FleetFinancialReportDto>>
        GetFleetReport(
            [FromQuery] int? year,
            [FromQuery] int? month,
            CancellationToken cancellationToken)
    {
        var today = GetToday();

        try
        {
            var report =
                await _repository.GetFleetFinancialReportAsync(
                    year ?? today.Year,
                    month ?? today.Month,
                    cancellationToken);

            return Ok(report);
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new
            {
                code = "INVALID_REPORT_PERIOD",
                message = exception.Message
            });
        }
    }

    [HttpGet("drivers")]
    public async Task<ActionResult<
        IReadOnlyList<DriverFinancialReportDto>>>
        GetDriverReports(
            [FromQuery] int? year,
            [FromQuery] int? month,
            CancellationToken cancellationToken)
    {
        var today = GetToday();

        try
        {
            var reports =
                await _repository.GetDriverFinancialReportsAsync(
                    year ?? today.Year,
                    month ?? today.Month,
                    cancellationToken);

            return Ok(reports);
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new
            {
                code = "INVALID_REPORT_PERIOD",
                message = exception.Message
            });
        }
    }

    [HttpGet("vehicles")]
    public async Task<ActionResult<
        IReadOnlyList<VehicleFinancialReportDto>>>
        GetVehicleReports(
            [FromQuery] int? year,
            [FromQuery] int? month,
            CancellationToken cancellationToken)
    {
        var today = GetToday();

        try
        {
            var reports =
                await _repository.GetVehicleFinancialReportsAsync(
                    year ?? today.Year,
                    month ?? today.Month,
                    cancellationToken);

            return Ok(reports);
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new
            {
                code = "INVALID_REPORT_PERIOD",
                message = exception.Message
            });
        }
    }

    [HttpGet("maintenance")]
    public async Task<ActionResult<MaintenanceReportDto>>
        GetMaintenanceReport(
            [FromQuery] int? year,
            [FromQuery] int? month,
            [FromQuery] int? vehicleId,
            CancellationToken cancellationToken)
    {
        var today = GetToday();

        if (vehicleId.HasValue && vehicleId.Value <= 0)
        {
            return BadRequest(new
            {
                code = "INVALID_VEHICLE_ID",
                message = "Vehicle ID must be greater than zero."
            });
        }

        try
        {
            var report =
                await _repository.GetMaintenanceReportAsync(
                    year ?? today.Year,
                    month ?? today.Month,
                    vehicleId,
                    cancellationToken);

            return Ok(report);
        }
        catch (KeyNotFoundException exception)
        {
            return NotFound(new
            {
                code = "VEHICLE_NOT_FOUND",
                message = exception.Message
            });
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new
            {
                code = "INVALID_REPORT_PERIOD",
                message = exception.Message
            });
        }
    }

    [HttpGet("period")]
    public async Task<ActionResult<PeriodFleetReportDto>>
        GetPeriodReport(
            [FromQuery] string? periodType,
            [FromQuery] DateOnly? referenceDate,
            CancellationToken cancellationToken)
    {
        var today = GetToday();

        try
        {
            var report =
                await _repository.GetPeriodFleetReportAsync(
                    periodType ?? "weekly",
                    referenceDate ?? today,
                    cancellationToken);

            return Ok(report);
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new
            {
                code = "INVALID_REPORT_PERIOD",
                message = exception.Message
            });
        }
    }

    [HttpGet("share/fleet")]
    public async Task<ActionResult<ShareableReportDto>>
        GetShareableFleetReport(
            [FromQuery] string? periodType,
            [FromQuery] DateOnly? referenceDate,
            CancellationToken cancellationToken)
    {
        try
        {
            var report =
                await _repository.GetPeriodFleetReportAsync(
                    periodType ?? "weekly",
                    referenceDate ?? GetToday(),
                    cancellationToken);

            return Ok(
                ShareableReportService.CreateFleetReport(
                    report));
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new
            {
                code = "INVALID_REPORT_PERIOD",
                message = exception.Message
            });
        }
    }

    [HttpGet("share/vehicle/{vehicleId:int}")]
    public async Task<ActionResult<ShareableReportDto>>
        GetShareableVehicleReport(
            int vehicleId,
            [FromQuery] string? periodType,
            [FromQuery] DateOnly? referenceDate,
            CancellationToken cancellationToken)
    {
        if (vehicleId <= 0)
        {
            return BadRequest(new
            {
                code = "INVALID_VEHICLE_ID",
                message = "Vehicle ID must be positive."
            });
        }

        try
        {
            var report =
                await _repository.GetPeriodFleetReportAsync(
                    periodType ?? "weekly",
                    referenceDate ?? GetToday(),
                    cancellationToken);

            return Ok(
                ShareableReportService.CreateVehicleReport(
                    report,
                    vehicleId));
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new
            {
                code = "INVALID_REPORT_PERIOD",
                message = exception.Message
            });
        }
        catch (KeyNotFoundException exception)
        {
            return NotFound(new
            {
                code = "VEHICLE_NOT_IN_REPORT",
                message = exception.Message
            });
        }
    }

    [HttpGet("share/driver/{driverId:int}")]
    public async Task<ActionResult<ShareableReportDto>>
        GetShareableDriverReport(
            int driverId,
            [FromQuery] string? periodType,
            [FromQuery] DateOnly? referenceDate,
            CancellationToken cancellationToken)
    {
        if (driverId <= 0)
        {
            return BadRequest(new
            {
                code = "INVALID_DRIVER_ID",
                message = "Driver ID must be positive."
            });
        }

        try
        {
            var report =
                await _repository.GetPeriodDriverReportAsync(
                    driverId,
                    periodType ?? "weekly",
                    referenceDate ?? GetToday(),
                    cancellationToken);

            return Ok(
                ShareableReportService.CreateDriverReport(
                    report));
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new
            {
                code = "INVALID_REPORT_PERIOD",
                message = exception.Message
            });
        }
        catch (KeyNotFoundException exception)
        {
            return NotFound(new
            {
                code = "DRIVER_NOT_FOUND",
                message = exception.Message
            });
        }
    }

    [HttpGet("period/driver/{driverId:int}")]
    public async Task<ActionResult<DriverPeriodReportingDto>>
        GetPeriodDriverReport(
            int driverId,
            [FromQuery] string? periodType,
            [FromQuery] DateOnly? referenceDate,
            CancellationToken cancellationToken)
    {
        if (driverId <= 0)
        {
            return BadRequest(new
            {
                code = "INVALID_DRIVER_ID",
                message = "Driver ID must be positive."
            });
        }

        try
        {
            var report =
                await _repository.GetPeriodDriverReportAsync(
                    driverId,
                    periodType ?? "weekly",
                    referenceDate ?? GetToday(),
                    cancellationToken);

            return Ok(report);
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new
            {
                code = "INVALID_REPORT_PERIOD",
                message = exception.Message
            });
        }
        catch (KeyNotFoundException exception)
        {
            return NotFound(new
            {
                code = "DRIVER_NOT_FOUND",
                message = exception.Message
            });
        }
    }
}
