using System;
using System.Globalization;
using System.Security.Cryptography;
using System.Text.Json;
using Carrr.Application.DTOs;

namespace Carrr.Infrastructure.Repositories;

internal static class ExpenseRequestFingerprint
{
    public const string Create = "CreateExpense";
    public const string Update = "UpdateExpense";
    public const string Payment = "AddPayment";
    public const string Allocation = "AddAllocation";

    private static string Money(decimal amount)
    {
        return amount.ToString(
            "G29",
            CultureInfo.InvariantCulture
        );
    }

    private static byte[] Compute<T>(T payload)
    {
        return SHA256.HashData(
            JsonSerializer.SerializeToUtf8Bytes(payload)
        );
    }

    public static byte[] ForExpense(
        int? expenseId,
        ExpenseRequest request)
    {
        return Compute(new
        {
            Version = 1,
            Operation = expenseId.HasValue ? Update : Create,
            ExpenseId = expenseId,
            request.VehicleId,
            ExpenseDate = request.ExpenseDate.ToString(
                "yyyy-MM-dd",
                CultureInfo.InvariantCulture
            ),
            ExpenseCategory = request.ExpenseCategory?.Trim(),
            Description = request.Description?.Trim(),
            TotalAmount = Money(request.TotalAmount),
            Notes = request.Notes?.Trim()
        });
    }

    public static byte[] ForPayment(
        int expenseId,
        ExpensePaymentRequest request)
    {
        return Compute(new
        {
            Version = 1,
            Operation = Payment,
            ExpenseId = expenseId,
            PaymentDateTime = request.PaymentDateTime.ToString(
                "O",
                CultureInfo.InvariantCulture
            ),
            request.PaidByParty,
            request.PaidByDriverId,
            request.PaidByOwnerId,
            Amount = Money(request.Amount),
            PaymentMethod = request.PaymentMethod?.Trim(),
            Notes = request.Notes?.Trim()
        });
    }

    public static byte[] ForAllocation(
        int expenseId,
        ExpenseAllocationRequest request)
    {
        return Compute(new
        {
            Version = 1,
            Operation = Allocation,
            ExpenseId = expenseId,
            request.ResponsibleParty,
            request.ResponsibleDriverId,
            request.ResponsibleOwnerId,
            Amount = Money(request.Amount),
            Notes = request.Notes?.Trim()
        });
    }
}
