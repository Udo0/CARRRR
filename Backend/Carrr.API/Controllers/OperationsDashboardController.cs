using Carrr.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace Carrr.API.Controllers;

[ApiController]
[Route("api/dashboard")]
public sealed class OperationsDashboardController
    : ControllerBase
{
    private readonly IOperationsDashboardRepository _repository;

    public OperationsDashboardController(
        IOperationsDashboardRepository repository)
    {
        _repository = repository;
    }

    [HttpGet("vehicles/status")]
    public async Task<IActionResult> GetVehicleStatus(
        CancellationToken ct)
    {
        return Ok(
            await _repository.GetVehicleStatusAsync(ct));
    }

    [HttpGet("attendance")]
    public async Task<IActionResult> GetAttendance(
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to,
        CancellationToken ct)
    {
        var today = DateOnly.FromDateTime(DateTime.Today);

        var start = from ?? new DateOnly(
            today.Year, today.Month, 1);

        var end = to ?? today;

        if (end > today)
            end = today;

        if (start > end)
        {
            return BadRequest(new
            {
                message = "Invalid attendance date range."
            });
        }

        if (end.DayNumber - start.DayNumber > 365)
        {
            return BadRequest(new
            {
                message = "Maximum date range is 366 days."
            });
        }

        return Ok(await _repository.GetAttendanceAsync(
            start, end, ct));
    }
}