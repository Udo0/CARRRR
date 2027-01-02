using Carrr.TrafficMonitor;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace Carrr.API.Controllers;

[ApiController]
[Authorize(Roles = "Owner")]
[Route("api/traffic")]
public sealed class TrafficController(TrafficStore store, IConfiguration config) : ControllerBase
{
    private string? Actor => config.GetValue<bool>("Traffic:Enabled")
        ? User.FindFirstValue(ClaimTypes.NameIdentifier) : null;

    [HttpPost("observations")]
    public async Task<IActionResult> Record(Observation observation, CancellationToken ct)
    {
        if (Actor is not { } actor) return NotFound();
        if (observation.Reading is null) return BadRequest();
        var result = await store.RecordAsync(observation, actor, ct);
        return result switch
        {
            Outcome.Invalid => BadRequest(),
            Outcome.Unavailable => NotFound(),
            Outcome.Stale or Outcome.Conflict => Conflict(new { outcome = result.ToString() }),
            _ => Ok(new { outcome = result.ToString() })
        };
    }

    [HttpGet("checks")]
    public async Task<IActionResult> Checks(CancellationToken ct, [FromQuery] long before = long.MaxValue)
    {
        if (Actor is null) return NotFound();
        return Ok(await store.ChecksAsync(before, ct));
    }

    [HttpGet("alerts/count")]
    public async Task<IActionResult> CountPending(CancellationToken ct)
    {
        if (Actor is null) return NotFound();
        return Ok(await store.PendingCountAsync(ct));
    }

    [HttpGet("alerts")]
    public async Task<IActionResult> Pending(CancellationToken ct, [FromQuery] long after = 0)
    {
        if (Actor is null) return NotFound();
        return Ok(await store.PendingAsync(after, ct));
    }

    public sealed record Resolution(string Notes);

    [HttpPost("alerts/{checkId:long}/resolve")]
    public async Task<IActionResult> Resolve(long checkId, Resolution request, CancellationToken ct)
    {
        if (Actor is not { } actor) return NotFound();
        if (string.IsNullOrWhiteSpace(request.Notes) || request.Notes.Length > 500) return BadRequest();
        return await store.ResolveAsync(checkId, actor, request.Notes, ct) ? NoContent() : Conflict();
    }
}
