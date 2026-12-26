using Carrr.Infrastructure.Repositories;

namespace Carrr.Tests;

public sealed class ExpenseBusinessDateTests
{
    [Theory]
    // Winter: Cairo is UTC+2, including the next calendar day.
    [InlineData(2026, 1, 15, 12, 0, 2026, 1, 15, 14, 0, true)]
    [InlineData(2026, 1, 15, 22, 30, 2026, 1, 16, 0, 30, true)]
    // Summer DST: Cairo is UTC+3.
    [InlineData(2026, 7, 15, 21, 30, 2026, 7, 16, 0, 30, true)]
    // The calendar date, not the device-generated time, is selected.
    [InlineData(2026, 1, 15, 12, 0, 2026, 1, 15, 23, 59, true)]
    [InlineData(2026, 1, 15, 12, 0, 2026, 1, 14, 0, 0, true)]
    [InlineData(2026, 1, 15, 12, 0, 2026, 1, 16, 0, 0, false)]
    [InlineData(2026, 7, 15, 20, 59, 2026, 7, 16, 0, 0, false)]
    public void ValidatesAgainstCairoCalendarDay(
        int uy, int um, int ud, int uh, int umin,
        int py, int pm, int pd, int ph, int pmin, bool expected)
    {
        var utcNow = new DateTime(uy, um, ud, uh, umin, 0, DateTimeKind.Utc);
        var payment = new DateTime(py, pm, pd, ph, pmin, 0);

        Assert.Equal(expected,
            ExpenseBusinessDate.IsValidPaymentDate(payment, utcNow));
    }

    [Fact]
    public void RejectsMissingPaymentDate()
    {
        Assert.False(ExpenseBusinessDate.IsValidPaymentDate(
            default, new DateTime(2026, 1, 15, 12, 0, 0, DateTimeKind.Utc)));
    }

    [Fact]
    public void ExpenseCreationUsesCairoDayAcrossUtcMidnight()
    {
        Assert.Equal(new DateOnly(2026, 7, 16), ExpenseBusinessDate.Today(
            new DateTime(2026, 7, 15, 21, 30, 0, DateTimeKind.Utc)));
    }
}
