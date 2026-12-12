
using Carrr.Application.DTOs;
using Carrr.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace Carrr.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public sealed class DailyRecordsController : ControllerBase
{
    private readonly IDailyRecordRepository _repository;

    public DailyRecordsController(
        IDailyRecordRepository repository)
    {
        _repository = repository;
    }

    [HttpGet("/api/daily-records")]
    public async Task<IActionResult> GetAll(
        [FromQuery] int? vehicleId,
        [FromQuery] int? driverId,
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to,
        CancellationToken ct)
    {
        try
        {
            return Ok(await _repository.GetAsync(
                vehicleId, driverId, from, to, ct));
        }
        catch (DailyRecordException ex)
        {
            return StatusCode(ex.StatusCode,
                new { message = ex.Message });
        }
    }

    [HttpGet("/api/daily-records/{id:int}")]
    public async Task<IActionResult> GetById(
        int id, CancellationToken ct)
    {
        var record = await _repository.GetByIdAsync(id, ct);

        return record is null
            ? NotFound()
            : Ok(record);
    }

    [HttpGet("/api/daily-records/vehicle/{id:int}")]
    public async Task<IActionResult> GetByVehicle(
        int id, CancellationToken ct)
    {
        return Ok(await _repository.GetAsync(
            vehicleId: id, ct: ct));
    }

    [HttpGet("/api/daily-records/driver/{id:int}")]
    public async Task<IActionResult> GetByDriver(
        int id, CancellationToken ct)
    {
        return Ok(await _repository.GetAsync(
            driverId: id, ct: ct));
    }

    [HttpPost("/api/daily-records")]
    public async Task<IActionResult> Create(
        [FromBody] DailyRecordRequest request,
        CancellationToken ct)
    {
        try
        {
            var record = await _repository.CreateAsync(
                request, ct);

            return CreatedAtAction(
                nameof(GetById),
                new { id = record.DailyRecordId },
                record);
        }
        catch (DailyRecordException ex)
        {
            return StatusCode(ex.StatusCode,
                new { message = ex.Message });
        }
    }

    [HttpPut("/api/daily-records/{id:int}")]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] DailyRecordRequest request,
        CancellationToken ct)
    {
        try
        {
            return Ok(await _repository.UpdateAsync(
                id, request, ct));
        }
        catch (DailyRecordException ex)
        {
            return StatusCode(ex.StatusCode,
                new { message = ex.Message });
        }
    }
}
