using Carrr.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace Carrr.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class VehiclesController : ControllerBase
{
    private readonly IVehicleRepository _repository;

    public VehiclesController(IVehicleRepository repository)
    {
        _repository = repository;
    }

    [HttpGet]
    public async Task<IActionResult> GetVehicles(
        CancellationToken cancellationToken)
    {
        return Ok(await _repository.GetAllAsync(
            cancellationToken));
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetVehicle(
        int id,
        CancellationToken cancellationToken)
    {
        var vehicle = await _repository.GetByIdAsync(
            id, cancellationToken);

        if (vehicle is null)
            return NotFound();

        return Ok(vehicle);
    }
}