using Carrr.Application.Exceptions;
using Carrr.Application.DTOs;
using Carrr.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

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
        var result = await _repository.GetByDriverIdAsync(driverId);

        if (result == null)
            return NotFound();

        return Ok(result);
    }

    [HttpGet("{driverId:int}/transactions")]
    public async Task<IActionResult> GetTransactions(int driverId)
    {
        var driver = await _repository.GetByDriverIdAsync(driverId);

        if (driver == null)
            return NotFound();

        return Ok(
            await _repository.GetTransactionsAsync(driverId));
    }

    [HttpPost("transactions")]
    public async Task<IActionResult> CreateTransaction(
        [FromBody] CreateDebtTransactionRequest request)
    {
        try
        {
            var result =
                await _repository.CreateTransactionAsync(request);

            return StatusCode(201, result);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (Exception ex) when (IsSqlConflict(ex))
        {
            return TransactionConflict();
        }
        catch (DebtConflictException ex)
        {
            return Conflict(new
            {
                code = ex.Code,
                message = ex.Message
            });
        }
    }

    [HttpPost("settlements")]
    public async Task<IActionResult> CreateSettlement(
        [FromBody] CreateDebtSettlementRequest request)
    {
        try
        {
            var result =
                await _repository.CreateSettlementAsync(request);

            if (result.IsReplay)
                return Ok(result);

            return StatusCode(201, result);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (Exception ex) when (IsSqlConflict(ex))
        {
            return TransactionConflict();
        }
        catch (DebtConflictException ex)
        {
            return Conflict(new
            {
                code = ex.Code,
                message = ex.Message
            });
        }
    }

    private static bool IsSqlConflict(Exception exception)
    {
        Exception? current = exception;

        while (current != null)
        {
            if (current is SqlException sqlException)
            {
                foreach (SqlError error in sqlException.Errors)
                {
                    if (error.Number is 1205 or 1222 or 2601 or 2627)
                        return true;
                }
            }

            current = current.InnerException;
        }

        return false;
    }

    private IActionResult TransactionConflict()
    {
        return Conflict(new
        {
            code = "DEBT_TRANSACTION_CONFLICT",
            message =
                "The transaction encountered a concurrent conflict. " +
                "Refresh the balance and retry using the same request ID."
        });
    }
}