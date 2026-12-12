using Carrr.Application.DTOs;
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

        return vehicle is null
            ? NotFound()
            : Ok(vehicle);
    }

    [HttpPost]
    public async Task<IActionResult> CreateVehicle(
        VehicleRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var vehicle = await _repository.CreateAsync(
                request, cancellationToken);

            return CreatedAtAction(
                nameof(GetVehicle),
                new { id = vehicle.VehicleId },
                vehicle);
        }
        catch (DuplicateVehicleException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdateVehicle(
        int id,
        VehicleRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var vehicle = await _repository.UpdateAsync(
                id, request, cancellationToken);

            return vehicle is null
                ? NotFound()
                : Ok(vehicle);
        }
        catch (DuplicateVehicleException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }
}