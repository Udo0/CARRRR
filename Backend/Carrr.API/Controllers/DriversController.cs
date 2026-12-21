using Carrr.Application.DTOs;
using Carrr.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace Carrr.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class DriversController : ControllerBase
{
    private readonly IDriverRepository _repository;

    public DriversController(IDriverRepository repository)
    {
        _repository = repository;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<DriverDto>>> GetDrivers(
        CancellationToken ct)
    {
        return Ok(await _repository.GetAllAsync(ct));
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<DriverDto>> GetDriver(
        int id, CancellationToken ct)
    {
        var driver = await _repository.GetByIdAsync(id, ct);

        return driver is null ? NotFound() : Ok(driver);
    }

    [HttpPost]
    public async Task<ActionResult<DriverDto>> CreateDriver(
        DriverRequest request, CancellationToken ct)
    {
        try
        {
            var driver = await _repository.CreateAsync(request, ct);

            return CreatedAtAction(
                nameof(GetDriver),
                new { id = driver.DriverId },
                driver);
        }
        catch (DuplicateDriverException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<DriverDto>> UpdateDriver(
        int id, DriverRequest request, CancellationToken ct)
    {
        try
        {
            var driver = await _repository.UpdateAsync(id, request, ct);

            return driver is null ? NotFound() : Ok(driver);
        }
        catch (DuplicateDriverException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }


    [HttpPatch("{id:int}/archive")]
    public async Task<IActionResult> ArchiveDriver(
        int id, CancellationToken ct)
    {
        try
        {
            var result = await _repository.SetArchivedAsync(
                id, true, ct);

            return result ? NoContent() : NotFound();
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }

    [HttpPatch("{id:int}/restore")]
    public async Task<IActionResult> RestoreDriver(
        int id, CancellationToken ct)
    {
        var result = await _repository.SetArchivedAsync(
            id, false, ct);

        return result ? NoContent() : NotFound();
    }

}
