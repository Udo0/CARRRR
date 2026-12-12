using Carrr.Application.DTOs;
using Carrr.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace Carrr.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public sealed class AssignmentsController : ControllerBase
{
    private readonly IAssignmentRepository _repository;

    public AssignmentsController(IAssignmentRepository repository)
    {
        _repository = repository;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken ct)
        => Ok(await _repository.GetAsync(ct: ct));

    [HttpGet("active")]
    public async Task<IActionResult> GetActive(CancellationToken ct)
        => Ok(await _repository.GetAsync(activeOnly: true, ct: ct));

    [HttpGet("vehicle/{id:int}")]
    public async Task<IActionResult> GetVehicleHistory(
        int id, CancellationToken ct)
        => Ok(await _repository.GetAsync(vehicleId: id, ct: ct));

    [HttpGet("driver/{id:int}")]
    public async Task<IActionResult> GetDriverHistory(
        int id, CancellationToken ct)
        => Ok(await _repository.GetAsync(driverId: id, ct: ct));

    [HttpPost]
    public async Task<IActionResult> Create(
        AssignmentRequest request, CancellationToken ct)
    {
        try
        {
            var assignment = await _repository.CreateAsync(request, ct);
            return StatusCode(201, assignment);
        }
        catch (AssignmentException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
    }

    [HttpPut("{id:int}/end")]
    public async Task<IActionResult> End(
        int id, EndAssignmentRequest request, CancellationToken ct)
    {
        try
        {
            return Ok(await _repository.EndAsync(id, request, ct));
        }
        catch (AssignmentException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
    }
}
