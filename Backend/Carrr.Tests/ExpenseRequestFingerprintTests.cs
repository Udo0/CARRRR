using System;
using Carrr.Application.DTOs;
using Carrr.Infrastructure.Repositories;

namespace Carrr.Tests;

public sealed class ExpenseRequestFingerprintTests
{
    private static ExpenseRequest Expense()
    {
        return new ExpenseRequest
        {
            RequestId = Guid.NewGuid(),
            VehicleId = 9901,
            ExpenseDate = new DateOnly(2026, 12, 15),
            ExpenseCategory = "Oil Change",
            Description = "Synthetic expense",
            TotalAmount = 1500m,
            Notes = "Test notes"
        };
    }

    private static ExpensePaymentRequest Payment()
    {
        return new ExpensePaymentRequest
        {
            RequestId = Guid.NewGuid(),
            PaymentDateTime = new DateTime(
                2026, 12, 15, 10, 30, 0,
                DateTimeKind.Unspecified
            ),
            PaidByParty = "Company",
            Amount = 500m,
            PaymentMethod = "Cash",
            Notes = "Synthetic payment"
        };
    }

    private static ExpenseAllocationRequest Allocation()
    {
        return new ExpenseAllocationRequest
        {
            RequestId = Guid.NewGuid(),
            ResponsibleParty = "Company",
            Amount = 250m,
            Notes = "Synthetic allocation"
        };
    }

    [Fact]
    public void F01_IdenticalPayloadProducesSameHash()
    {
        var request = Expense();

        var first = ExpenseRequestFingerprint
            .ForExpense(null, request);

        var second = ExpenseRequestFingerprint
            .ForExpense(null, request);

        Assert.Equal(first, second);
    }

    [Fact]
    public void F02_RequestIdDoesNotChangeHash()
    {
        var first = Expense();
        var second = Expense();

        Assert.NotEqual(first.RequestId, second.RequestId);

        Assert.Equal(
            ExpenseRequestFingerprint.ForExpense(null, first),
            ExpenseRequestFingerprint.ForExpense(null, second)
        );
    }

    [Fact]
    public void F03_DecimalScaleIsNormalized()
    {
        var first = Expense();
        var second = Expense();

        first.TotalAmount = 1500m;
        second.TotalAmount = 1500.00m;

        Assert.Equal(
            ExpenseRequestFingerprint.ForExpense(null, first),
            ExpenseRequestFingerprint.ForExpense(null, second)
        );
    }

    [Fact]
    public void F04_OnePiastreChangesHash()
    {
        var first = Expense();
        var second = Expense();

        second.TotalAmount = 1500.01m;

        Assert.NotEqual(
            ExpenseRequestFingerprint.ForExpense(null, first),
            ExpenseRequestFingerprint.ForExpense(null, second)
        );
    }

    [Fact]
    public void F05_VehicleChangesHash()
    {
        var first = Expense();
        var second = Expense();

        second.VehicleId = 9902;

        Assert.NotEqual(
            ExpenseRequestFingerprint.ForExpense(null, first),
            ExpenseRequestFingerprint.ForExpense(null, second)
        );
    }

    [Fact]
    public void F06_ExpenseDateChangesHash()
    {
        var first = Expense();
        var second = Expense();

        second.ExpenseDate = second.ExpenseDate.AddDays(1);

        Assert.NotEqual(
            ExpenseRequestFingerprint.ForExpense(null, first),
            ExpenseRequestFingerprint.ForExpense(null, second)
        );
    }

    [Fact]
    public void F07_NotesChangeHash()
    {
        var first = Expense();
        var second = Expense();

        second.Notes = "Different synthetic notes";

        Assert.NotEqual(
            ExpenseRequestFingerprint.ForExpense(null, first),
            ExpenseRequestFingerprint.ForExpense(null, second)
        );
    }

    [Fact]
    public void F08_CreateAndUpdateAreDifferent()
    {
        var request = Expense();

        Assert.NotEqual(
            ExpenseRequestFingerprint.ForExpense(null, request),
            ExpenseRequestFingerprint.ForExpense(9901, request)
        );
    }

    [Fact]
    public void F09_UpdateTargetChangesHash()
    {
        var request = Expense();

        Assert.NotEqual(
            ExpenseRequestFingerprint.ForExpense(9901, request),
            ExpenseRequestFingerprint.ForExpense(9902, request)
        );
    }

    [Fact]
    public void F10_PaymentAmountChangesHash()
    {
        var first = Payment();
        var second = Payment();

        second.Amount = 500.01m;

        Assert.NotEqual(
            ExpenseRequestFingerprint.ForPayment(9901, first),
            ExpenseRequestFingerprint.ForPayment(9901, second)
        );
    }

    [Fact]
    public void F11_PaymentMethodChangesHash()
    {
        var first = Payment();
        var second = Payment();

        second.PaymentMethod = "Instapay";

        Assert.NotEqual(
            ExpenseRequestFingerprint.ForPayment(9901, first),
            ExpenseRequestFingerprint.ForPayment(9901, second)
        );
    }

    [Fact]
    public void F12_PaymentPartyChangesHash()
    {
        var first = Payment();
        var second = Payment();

        second.PaidByParty = "Driver";
        second.PaidByDriverId = 9905;

        Assert.NotEqual(
            ExpenseRequestFingerprint.ForPayment(9901, first),
            ExpenseRequestFingerprint.ForPayment(9901, second)
        );
    }

    [Fact]
    public void F13_AllocationAmountChangesHash()
    {
        var first = Allocation();
        var second = Allocation();

        second.Amount = 250.01m;

        Assert.NotEqual(
            ExpenseRequestFingerprint.ForAllocation(9901, first),
            ExpenseRequestFingerprint.ForAllocation(9901, second)
        );
    }

    [Fact]
    public void F14_AllocationPartyChangesHash()
    {
        var first = Allocation();
        var second = Allocation();

        second.ResponsibleParty = "Driver";
        second.ResponsibleDriverId = 9905;

        Assert.NotEqual(
            ExpenseRequestFingerprint.ForAllocation(9901, first),
            ExpenseRequestFingerprint.ForAllocation(9901, second)
        );
    }

    [Fact]
    public void F15_WhitespaceIsNormalized()
    {
        var first = Expense();
        var second = Expense();

        second.Notes = "   Test notes   ";
        second.Description = "  Synthetic expense  ";

        Assert.Equal(
            ExpenseRequestFingerprint.ForExpense(null, first),
            ExpenseRequestFingerprint.ForExpense(null, second)
        );
    }

    [Fact]
    public void F16_AllOperationsProduce32ByteHashes()
    {
        Assert.Equal(
            32,
            ExpenseRequestFingerprint.ForExpense(
                null, Expense()
            ).Length
        );

        Assert.Equal(
            32,
            ExpenseRequestFingerprint.ForExpense(
                9901, Expense()
            ).Length
        );

        Assert.Equal(
            32,
            ExpenseRequestFingerprint.ForPayment(
                9901, Payment()
            ).Length
        );

        Assert.Equal(
            32,
            ExpenseRequestFingerprint.ForAllocation(
                9901, Allocation()
            ).Length
        );
    }
}
