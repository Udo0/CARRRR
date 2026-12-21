
using Carrr.Application.DTOs;
using Carrr.Application.Interfaces;
using Carrr.Infrastructure.Repositories;
using Microsoft.AspNetCore.Mvc;

namespace Carrr.API.Controllers;

[ApiController]
[Route("api/expenses")]
public sealed class ExpensesController : ControllerBase
{
    private readonly IExpenseRepository _repository;

    public ExpensesController(IExpenseRepository repository)
    {
        _repository = repository;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(
        CancellationToken ct)
    {
        return Ok(await _repository.GetAllAsync(ct));
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(
        int id, CancellationToken ct)
    {
        var expense = await _repository.GetByIdAsync(id, ct);

        return expense == null
            ? NotFound(new { message = "Expense not found." })
            : Ok(expense);
    }

    [HttpGet("vehicle/{vehicleId:int}")]
    public async Task<IActionResult> GetByVehicle(
        int vehicleId, CancellationToken ct)
    {
        return Ok(await _repository.GetByVehicleIdAsync(
            vehicleId, ct));
    }

    [HttpPost]
    public async Task<IActionResult> Create(
        ExpenseRequest request, CancellationToken ct)
    {
        try
        {
            var expense = await _repository.CreateAsync(
                request, ct);

            return CreatedAtAction(
                nameof(GetById),
                new { id = expense.ExpenseId },
                expense);
        }
        catch (ExpenseException ex)
        {
            return StatusCode(
                ex.StatusCode,
                new { message = ex.Message });
        }
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(
        int id,
        ExpenseRequest request,
        CancellationToken ct)
    {
        try
        {
            var expense = await _repository.UpdateAsync(
                id, request, ct);

            return expense == null
                ? NotFound(new { message = "Expense not found." })
                : Ok(expense);
        }
        catch (ExpenseException ex)
        {
            return StatusCode(
                ex.StatusCode,
                new { message = ex.Message });
        }
    }

    [HttpPost("{id:int}/payments")]
    public async Task<IActionResult> AddPayment(
        int id,
        ExpensePaymentRequest request,
        CancellationToken ct)
    {
        try
        {
            var expense = await _repository.AddPaymentAsync(
                id, request, ct);

            return expense == null
                ? NotFound(new { message = "Expense not found." })
                : Ok(expense);
        }
        catch (ExpenseException ex)
        {
            return StatusCode(
                ex.StatusCode,
                new { message = ex.Message });
        }
    }

    [HttpPost("{id:int}/allocations")]
    public async Task<IActionResult> AddAllocation(
        int id,
        ExpenseAllocationRequest request,
        CancellationToken ct)
    {
        try
        {
            var expense = await _repository.AddAllocationAsync(
                id, request, ct);

            return expense == null
                ? NotFound(new { message = "Expense not found." })
                : Ok(expense);
        }
        catch (ExpenseException ex)
        {
            return StatusCode(
                ex.StatusCode,
                new { message = ex.Message });
        }
    }
}
