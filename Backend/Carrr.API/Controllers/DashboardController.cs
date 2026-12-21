using Carrr.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace Carrr.API.Controllers;

[ApiController]
[Route("api/dashboard")]
public sealed class DashboardController : ControllerBase
{
    private readonly IDashboardRepository _repository;

    public DashboardController(
        IDashboardRepository repository)
    {
        _repository = repository;
    }

    [HttpGet]
    public async Task<IActionResult> Get(
        [FromQuery] int? year,
        [FromQuery] int? month,
        CancellationToken ct)
    {
        var today = DateTime.Today;

        var selectedYear = year ?? today.Year;
        var selectedMonth = month ?? today.Month;

        if (selectedYear < 1 || selectedYear > 9999 ||
            selectedMonth < 1 || selectedMonth > 12)
        {
            return BadRequest(new
            {
                message = "Invalid year or month."
            });
        }

        var monthStart = new DateOnly(
            selectedYear,
            selectedMonth,
            1);

        return Ok(await _repository.GetMonthlyAsync(
            monthStart, ct));
    }
}