using System.Globalization;
using Carrr.Application.Services;
using Xunit;

namespace Carrr.Tests;

public sealed class ReportingPeriodServiceTests
{
    private static DateOnly Parse(string value) =>
        DateOnly.ParseExact(
            value,
            "yyyy-MM-dd",
            CultureInfo.InvariantCulture);

    [Theory]
    [InlineData("2026-12-17", "2026-12-12", "2026-12-17", "2026-12-18", true, 6)]
    [InlineData("2026-12-10", "2026-12-05", "2026-12-11", "2026-12-11", false, 7)]
    [InlineData("2026-12-12", "2026-12-12", "2026-12-17", "2026-12-18", true, 6)]
    [InlineData("2026-12-11", "2026-12-05", "2026-12-11", "2026-12-11", false, 7)]
    public void WeeklyPeriod_ResolvesCorrectly(
        string reference,
        string expectedStart,
        string expectedEnd,
        string expectedScheduledEnd,
        bool expectedPartial,
        int expectedDays)
    {
        var result = ReportingPeriodService.Resolve(
            "weekly",
            Parse(reference),
            Parse("2026-12-17"));

        Assert.Equal("weekly", result.PeriodType);
        Assert.Equal(Parse(expectedStart), result.PeriodStart);
        Assert.Equal(Parse(expectedEnd), result.PeriodEnd);
        Assert.Equal(
            Parse(expectedScheduledEnd),
            result.ScheduledPeriodEnd);

        Assert.Equal(expectedPartial, result.IsPartialPeriod);
        Assert.Equal(expectedDays, result.CalendarDays);
    }

    [Theory]
    [InlineData("2026-12-17", "2026-12-01", "2026-12-17", "2026-12-31", true, 17)]
    [InlineData("2026-11-15", "2026-11-01", "2026-11-30", "2026-11-30", false, 30)]
    [InlineData("2024-02-15", "2024-02-01", "2024-02-29", "2024-02-29", false, 29)]
    [InlineData("2025-02-15", "2025-02-01", "2025-02-28", "2025-02-28", false, 28)]
    public void MonthlyPeriod_ResolvesCorrectly(
        string reference,
        string expectedStart,
        string expectedEnd,
        string expectedScheduledEnd,
        bool expectedPartial,
        int expectedDays)
    {
        var result = ReportingPeriodService.Resolve(
            "monthly",
            Parse(reference),
            Parse("2026-12-17"));

        Assert.Equal("monthly", result.PeriodType);
        Assert.Equal(Parse(expectedStart), result.PeriodStart);
        Assert.Equal(Parse(expectedEnd), result.PeriodEnd);
        Assert.Equal(
            Parse(expectedScheduledEnd),
            result.ScheduledPeriodEnd);

        Assert.Equal(expectedPartial, result.IsPartialPeriod);
        Assert.Equal(expectedDays, result.CalendarDays);
    }

    [Fact]
    public void WeeklyPeriod_CrossesMonthBoundary()
    {
        var result = ReportingPeriodService.Resolve(
            "weekly",
            Parse("2026-12-01"),
            Parse("2026-12-17"));

        Assert.Equal(Parse("2026-11-28"), result.PeriodStart);
        Assert.Equal(Parse("2026-12-04"), result.PeriodEnd);
        Assert.Equal(7, result.CalendarDays);
        Assert.False(result.IsPartialPeriod);
    }

    [Fact]
    public void WeeklyPeriod_CrossesYearBoundary()
    {
        var result = ReportingPeriodService.Resolve(
            "weekly",
            Parse("2027-01-01"),
            Parse("2027-01-02"));

        Assert.Equal(Parse("2026-12-26"), result.PeriodStart);
        Assert.Equal(Parse("2027-01-01"), result.PeriodEnd);
        Assert.Equal(7, result.CalendarDays);
        Assert.False(result.IsPartialPeriod);
    }

    [Theory]
    [InlineData("weekly")]
    [InlineData("monthly")]
    public void FutureReferenceDate_IsRejected(string periodType)
    {
        Assert.Throws<ArgumentException>(() =>
            ReportingPeriodService.Resolve(
                periodType,
                Parse("2026-12-18"),
                Parse("2026-12-17")));
    }

    [Theory]
    [InlineData("daily")]
    [InlineData("yearly")]
    [InlineData("")]
    [InlineData("   ")]
    public void UnsupportedPeriodType_IsRejected(string periodType)
    {
        Assert.Throws<ArgumentException>(() =>
            ReportingPeriodService.Resolve(
                periodType,
                Parse("2026-12-17"),
                Parse("2026-12-17")));
    }

    [Theory]
    [InlineData("1899-12-31")]
    [InlineData("9999-01-01")]
    public void UnsupportedYear_IsRejected(string reference)
    {
        Assert.Throws<ArgumentException>(() =>
            ReportingPeriodService.Resolve(
                "monthly",
                Parse(reference),
                Parse("2026-12-17")));
    }

    [Theory]
    [InlineData(" WEEKLY ", "weekly")]
    [InlineData(" Monthly ", "monthly")]
    public void PeriodType_IsNormalized(
        string input,
        string expected)
    {
        var result = ReportingPeriodService.Resolve(
            input,
            Parse("2026-12-17"),
            Parse("2026-12-17"));

        Assert.Equal(expected, result.PeriodType);
    }

    [Fact]
    public void FirstDayOfWeek_ReturnsOneCalendarDay()
    {
        var result = ReportingPeriodService.Resolve(
            "weekly",
            Parse("2026-12-12"),
            Parse("2026-12-12"));

        Assert.Equal(1, result.CalendarDays);
        Assert.True(result.IsPartialPeriod);
    }

    [Fact]
    public void LastDayOfWeek_ReturnsCompletePeriod()
    {
        var result = ReportingPeriodService.Resolve(
            "weekly",
            Parse("2026-12-18"),
            Parse("2026-12-18"));

        Assert.Equal(7, result.CalendarDays);
        Assert.False(result.IsPartialPeriod);
    }

    [Fact]
    public void FirstDayOfMonth_ReturnsOneCalendarDay()
    {
        var result = ReportingPeriodService.Resolve(
            "monthly",
            Parse("2026-12-01"),
            Parse("2026-12-01"));

        Assert.Equal(1, result.CalendarDays);
        Assert.True(result.IsPartialPeriod);
    }

    [Fact]
    public void LastDayOfMonth_ReturnsCompletePeriod()
    {
        var result = ReportingPeriodService.Resolve(
            "monthly",
            Parse("2026-12-31"),
            Parse("2026-12-31"));

        Assert.Equal(31, result.CalendarDays);
        Assert.False(result.IsPartialPeriod);
    }
}
