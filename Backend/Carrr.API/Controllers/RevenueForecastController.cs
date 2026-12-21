using Carrr.Application.DTOs;
using Carrr.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace Carrr.API.Controllers;

[ApiController]
[Route("api/dashboard/revenue-forecast")]
public sealed class RevenueForecastController : ControllerBase
{
    private readonly IRevenueForecastRepository _repository;

    public RevenueForecastController(
        IRevenueForecastRepository repository)
    {
        _repository = repository;
    }

    [HttpGet]
    public async Task<ActionResult<RevenueForecastDto>> GetForecast(
        [FromQuery] int? year,
        [FromQuery] int? month,
        CancellationToken ct)
    {
        var today = TimeZoneInfo.ConvertTimeBySystemTimeZoneId(
            DateTimeOffset.UtcNow,
            "Egypt Standard Time");

        var selectedYear = year ?? today.Year;
        var selectedMonth = month ?? today.Month;

        if (selectedYear < 1900 || selectedYear > 9998)
        {
            return BadRequest("Invalid year.");
        }

        if (selectedMonth < 1 || selectedMonth > 12)
        {
            return BadRequest("Month must be between 1 and 12.");
        }

        var forecast = await _repository.GetForecastAsync(
            selectedYear,
            selectedMonth,
            ct);

        return Ok(forecast);
    }
}