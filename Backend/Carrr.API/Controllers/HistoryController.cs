
using Microsoft.AspNetCore.Mvc;
using Carrr.Application.Interfaces;
using Carrr.Application.DTOs;

namespace Carrr.API.Controllers;

[ApiController]
[Route("api/history")]
public sealed class HistoryController(
    IVehicleRepository vehicles,
    IDriverRepository drivers,
    IAssignmentRepository assignments,
    IAgreementRepository agreements,
    IDailyRecordRepository dailyRecords,
    IExpenseRepository expenses,
    IDebtRepository debts) : ControllerBase
{
    [HttpGet("vehicle/{id:int}")]
    public async Task<IActionResult> GetVehicleHistory(
        int id, CancellationToken ct)
    {
        var vehicle = await vehicles.GetByIdAsync(id, ct);

        if (vehicle is null)
            return NotFound(new { message = "Vehicle not found." });

        var assignmentHistory = await assignments.GetAsync(
            vehicleId: id, ct: ct);

        var agreementHistory = new List<AgreementDto>();

        foreach (var assignment in assignmentHistory)
        {
            agreementHistory.AddRange(
                await agreements.GetAsync(
                    assignmentId: assignment.AssignmentId,
                    ct: ct));
        }

        var records = await dailyRecords.GetAsync(
            vehicleId: id, ct: ct);

        var expenseHistory = await expenses.GetByVehicleIdAsync(
            id, ct);

        return Ok(new
        {
            Vehicle = vehicle,
            Assignments = assignmentHistory,
            Agreements = agreementHistory,
            DailyRecords = records,
            Expenses = expenseHistory
        });
    }

    [HttpGet("driver/{id:int}")]
    public async Task<IActionResult> GetDriverHistory(
        int id, CancellationToken ct)
    {
        var driver = await drivers.GetByIdAsync(id, ct);

        if (driver is null)
            return NotFound(new { message = "Driver not found." });

        var assignmentHistory = await assignments.GetAsync(
            driverId: id, ct: ct);

        var agreementHistory = new List<AgreementDto>();

        foreach (var assignment in assignmentHistory)
        {
            agreementHistory.AddRange(
                await agreements.GetAsync(
                    assignmentId: assignment.AssignmentId,
                    ct: ct));
        }

        var records = await dailyRecords.GetAsync(
            driverId: id, ct: ct);

        var balance = await debts.GetByDriverIdAsync(id);

        var transactions = await debts.GetTransactionsAsync(id);

        return Ok(new
        {
            Driver = driver,
            Assignments = assignmentHistory,
            Agreements = agreementHistory,
            DailyRecords = records,
            DebtBalance = balance,
            DebtTransactions = transactions
        });
    }
}
