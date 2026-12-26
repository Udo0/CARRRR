namespace Carrr.Infrastructure.Repositories;

internal static class ExpenseBusinessDate
{
    // Expense dates and stored payment timestamps are Cairo business dates.
    // The payment form selects a calendar day, not a precise instant.
    private static readonly TimeZoneInfo CairoZone =
        TimeZoneInfo.FindSystemTimeZoneById("Egypt Standard Time");

    internal static DateOnly Today(DateTime utcNow) =>
        DateOnly.FromDateTime(
            TimeZoneInfo.ConvertTimeFromUtc(utcNow, CairoZone));

    internal static bool IsValidPaymentDate(
        DateTime paymentDateTime, DateTime utcNow) =>
        paymentDateTime != default &&
        DateOnly.FromDateTime(paymentDateTime) <= Today(utcNow);
}
