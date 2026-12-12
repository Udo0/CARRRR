using Carrr.Application.DTOs;
using Carrr.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace Carrr.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public sealed class AgreementsController : ControllerBase
{
    private readonly IAgreementRepository _repository;

    public AgreementsController(IAgreementRepository repository)
    {
        _repository = repository;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken ct)
        => Ok(await _repository.GetAsync(ct: ct));

    [HttpGet("active")]
    public async Task<IActionResult> GetActive(CancellationToken ct)
        => Ok(await _repository.GetAsync(activeOnly: true, ct: ct));

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(
        int id, CancellationToken ct)
    {
        var agreement = await _repository.GetByIdAsync(id, ct);

        return agreement is null ? NotFound() : Ok(agreement);
    }

    [HttpGet("assignment/{id:int}")]
    public async Task<IActionResult> GetHistory(
        int id, CancellationToken ct)
        => Ok(await _repository.GetAsync(
            assignmentId: id, ct: ct));

    [HttpPost]
    public async Task<IActionResult> Create(
        AgreementRequest request, CancellationToken ct)
    {
        try
        {
            var agreement = await _repository.CreateAsync(
                request, ct);

            return CreatedAtAction(
                nameof(GetById),
                new { id = agreement.AgreementId },
                agreement);
        }
        catch (AgreementException ex)
        {
            return StatusCode(
                ex.StatusCode, new { message = ex.Message });
        }
    }

    [HttpPut("{id:int}/end")]
    public async Task<IActionResult> End(
        int id, EndAgreementRequest request,
        CancellationToken ct)
    {
        try
        {
            return Ok(await _repository.EndAsync(id, request, ct));
        }
        catch (AgreementException ex)
        {
            return StatusCode(
                ex.StatusCode, new { message = ex.Message });
        }
    }

    [HttpPost("{id:int}/renew")]
    public async Task<IActionResult> Renew(
        int id, AgreementTermsRequest request,
        CancellationToken ct)
    {
        try
        {
            var agreement = await _repository.RenewAsync(
                id, request, ct);

            return CreatedAtAction(
                nameof(GetById),
                new { id = agreement.AgreementId },
                agreement);
        }
        catch (AgreementException ex)
        {
            return StatusCode(
                ex.StatusCode, new { message = ex.Message });
        }
    }
}
