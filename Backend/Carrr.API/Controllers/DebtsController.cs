
using Carrr.Application.DTOs;
using Carrr.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace Carrr.API.Controllers;

[ApiController]
[Route("api/debts")]
public class DebtsController : ControllerBase
{
    private readonly IDebtRepository _repository;

    public DebtsController(IDebtRepository repository)
    {
        _repository = repository;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        return Ok(await _repository.GetAllAsync());
    }

    [HttpGet("{driverId:int}")]
    public async Task<IActionResult> GetByDriverId(int driverId)
    {
        var debt = await _repository.GetByDriverIdAsync(driverId);

        if (debt == null)
            return NotFound(new { message = "Driver not found." });

        return Ok(debt);
    }

    [HttpGet("{driverId:int}/transactions")]
    public async Task<IActionResult> GetTransactions(int driverId)
    {
        var driver = await _repository.GetByDriverIdAsync(driverId);

        if (driver == null)
            return NotFound(new { message = "Driver not found." });

        return Ok(
            await _repository.GetTransactionsAsync(driverId));
    }

    [HttpPost("transactions")]
    public async Task<IActionResult> CreateTransaction(
        [FromBody] CreateDebtTransactionRequest request)
    {
        try
        {
            var transaction =
                await _repository.CreateTransactionAsync(request);

            return StatusCode(201, transaction);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }
}
