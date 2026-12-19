using Carrr.Application.DTOs;

namespace Carrr.Application.Services;

public static class ReportingPeriodService
{
    public static ReportingPeriodDto Resolve(
        string periodType,
        DateOnly referenceDate,
        DateOnly today)
    {
        if (referenceDate.Year < 1900 ||
            referenceDate.Year > 9998)
        {
            throw new ArgumentException(
                "Unsupported reporting year.");
        }

        if (referenceDate > today)
        {
            throw new ArgumentException(
                "Future reporting dates are not allowed.");
        }

        DateOnly start;
        DateOnly scheduledEnd;

        var normalizedType =
            periodType.Trim().ToLowerInvariant();

        switch (normalizedType)
        {
            case "weekly":

                var daysSinceSaturday =
                    ((int)referenceDate.DayOfWeek + 1) % 7;

                start = referenceDate.AddDays(
                    -daysSinceSaturday);

                scheduledEnd = start.AddDays(6);

                break;

            case "monthly":

                start = new DateOnly(
                    referenceDate.Year,
                    referenceDate.Month,
                    1);

                scheduledEnd = start.AddMonths(1).AddDays(-1);

                break;

            default:

                throw new ArgumentException(
                    "Period type must be weekly or monthly.");
        }

        return new ReportingPeriodDto
        {
            PeriodType = normalizedType,
            PeriodStart = start,
            PeriodEnd = scheduledEnd > today
                ? today
                : scheduledEnd,
            ScheduledPeriodEnd = scheduledEnd
        };
    }
}
