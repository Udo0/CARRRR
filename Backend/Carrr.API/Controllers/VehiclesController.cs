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

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteVehicle(
        int id,
        CancellationToken cancellationToken)
    {
        try
        {
            var deleted = await _repository.DeleteAsync(
                id, cancellationToken);

            return deleted ? NoContent() : NotFound();
        }
        catch (InvalidOperationException ex)
            when (ex.InnerException is Microsoft.EntityFrameworkCore.DbUpdateException)
        {
            return Conflict(new
            {
                message = "This vehicle has related records and cannot be deleted."
            });
        }
    }

    [HttpPatch("{id:int}/archive")]
    public async Task<IActionResult> ArchiveVehicle(
        int id,
        CancellationToken cancellationToken)
    {
        try
        {
            var updated = await _repository.SetArchivedAsync(
                id, true, cancellationToken);

            return updated ? NoContent() : NotFound();
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }

    [HttpPatch("{id:int}/restore")]
    public async Task<IActionResult> RestoreVehicle(
        int id,
        CancellationToken cancellationToken)
    {
        var updated = await _repository.SetArchivedAsync(
            id, false, cancellationToken);

        return updated ? NoContent() : NotFound();
    }
}
