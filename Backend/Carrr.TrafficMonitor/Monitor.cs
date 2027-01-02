using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Carrr.TrafficMonitor;

// Integers are piastres. Missing JSON properties must never become a confirmed zero.
public sealed record Reading(DateTimeOffset ObservedAt, int? Count, long? Total, long? Settlement)
{
    public bool Valid(DateTimeOffset now) =>
        ObservedAt != default && ObservedAt <= now &&
        Count is >= 0 && Total is >= 0 && Settlement is >= 0;
}

public enum Outcome { Invalid, Unavailable, Baseline, Duplicate, Conflict, Stale, Recorded, Alert }

public static class Comparison
{
    public static Outcome Decide(Reading? last, Reading next, DateTimeOffset now)
    {
        if (!next.Valid(now)) return Outcome.Invalid;
        if (last is null) return Outcome.Baseline;
        if (next.ObservedAt < last.ObservedAt) return Outcome.Stale;
        if (next.ObservedAt == last.ObservedAt)
            return last == next ? Outcome.Duplicate : Outcome.Conflict;
        return next.Count > last.Count || next.Total > last.Total
            ? Outcome.Alert : Outcome.Recorded;
    }
}

// A future authorized adapter supplies only enrolled registrations.
// A null reading means a failed check. Never turn it into a zero.
public sealed record Observation(int VehicleId, string Plate, Reading? Reading);
public interface ITrafficProvider
{
    IAsyncEnumerable<Observation> ReadAsync(DateOnly cairoDay, CancellationToken cancellationToken);
}

public sealed class TrafficWorker(IServiceScopeFactory scopes, TimeProvider clock,
    ILogger<TrafficWorker> logger) : BackgroundService
{
    public static DateOnly? Due(DateTimeOffset now, DateOnly? completed)
    {
        var local = TimeZoneInfo.ConvertTimeBySystemTimeZoneId(now, "Africa/Cairo");
        var day = DateOnly.FromDateTime(local.DateTime);
        return local.Hour >= 4 && completed != day ? day : null;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        DateOnly? completed = null;
        while (!stoppingToken.IsCancellationRequested)
        {
            if (Due(clock.GetUtcNow(), completed) is { } day)
            {
                try
                {
                    await using var scope = scopes.CreateAsyncScope();
                    var provider = scope.ServiceProvider.GetRequiredService<ITrafficProvider>();
                    var store = scope.ServiceProvider.GetRequiredService<TrafficStore>();
                    await foreach (var item in provider.ReadAsync(day, stoppingToken))
                    {
                        var result = await store.RecordAsync(item, "provider", stoppingToken);
                        if (result is Outcome.Invalid or Outcome.Unavailable or Outcome.Conflict or Outcome.Stale)
                            logger.LogWarning("Traffic observation rejected: {Reason}", result);
                    }
                    completed = day;
                }
                catch (Exception) when (!stoppingToken.IsCancellationRequested)
                {
                    // Provider exceptions may contain sensitive URLs or body data.
                    logger.LogError("Traffic run interrupted. Will retry in 15 minutes.");
                }
            }
            await Task.Delay(TimeSpan.FromMinutes(15), clock, stoppingToken);
        }
    }
}
