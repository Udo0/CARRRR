using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;

namespace Carrr.TrafficMonitor;

public sealed class Registration
{
    public required string LicensePlate { get; set; }
    public int? OwnerID { get; set; }
}

public sealed class Snapshot
{
    public long CheckId { get; set; }
    public required string Plate { get; set; }
    public int? RegisteredOwnerId { get; set; }
    public DateTimeOffset ObservedAt { get; set; }
    public int FineCount { get; set; }
    public long Total { get; set; }
    public long Settlement { get; set; }
}

public sealed class AlertRow
{
    public long CheckId { get; set; }
    public int VehicleId { get; set; }
    public required string Plate { get; set; }
    public DateTimeOffset ObservedAt { get; set; }
    public int FineCount { get; set; }
    public int PreviousCount { get; set; }
    public long Total { get; set; }
    public long PreviousTotal { get; set; }
    public long Settlement { get; set; }
    public long Difference => Total - PreviousTotal;
    public int CountChange => FineCount - PreviousCount;
}

public sealed class CheckRow
{
    public long CheckId { get; set; }
    public int VehicleId { get; set; }
    public required string Plate { get; set; }
    public DateTimeOffset CheckedAt { get; set; }
    public DateTimeOffset? ObservedAt { get; set; }
    public int? FineCount { get; set; }
    public long? Total { get; set; }
    public long? Settlement { get; set; }
    public required string Actor { get; set; }
    public required string Status { get; set; }
    public DateTimeOffset? ResolvedAt { get; set; }
    public string? ResolvedBy { get; set; }
    public string? Notes { get; set; }
}

public sealed class TrafficStore(DatabaseFacade db, TimeProvider clock)
{
    public async Task<Outcome> RecordAsync(Observation input, string actor, CancellationToken ct)
    {
        var id = input.VehicleId;
        var next = input.Reading;
        if (id <= 0 || string.IsNullOrWhiteSpace(input.Plate) ||
            string.IsNullOrWhiteSpace(actor) || actor.Length > 128) return Outcome.Invalid;

        await using var tx = await db.BeginTransactionAsync(ct);
        // All writers lock the same vehicle before reading the previous accepted check.
        var vehicle = (await db.SqlQuery<Registration>($"""
            SELECT LicensePlate, OwnerID FROM dbo.Vehicles WITH (UPDLOCK,HOLDLOCK)
            WHERE VehicleID={id} AND IsArchived=0
            """).ToListAsync(ct)).SingleOrDefault();
        if (vehicle is null || vehicle.LicensePlate != input.Plate) return Outcome.Unavailable;

        var previous = (await db.SqlQuery<Snapshot>($"""
            SELECT TOP (1) CheckId, Plate, RegisteredOwnerId, ObservedAt, FineCount, Total, Settlement
            FROM dbo.VehicleFineChecks WHERE VehicleId={id} AND ObservedAt IS NOT NULL
            ORDER BY CheckId DESC
            """).ToListAsync(ct)).SingleOrDefault();

        Reading? last = previous is not null && previous.Plate == input.Plate &&
            previous.RegisteredOwnerId == vehicle.OwnerID
            ? new(previous.ObservedAt, previous.FineCount, previous.Total, previous.Settlement) : null;
        var outcome = next is null ? Outcome.Invalid : Comparison.Decide(last, next, clock.GetUtcNow());
        if (outcome is Outcome.Conflict or Outcome.Duplicate or Outcome.Stale) return outcome;
        if (outcome == Outcome.Invalid) next = null;

        // Failed checks have no observation, so they never replace the last good reading.
        var ids = await db.SqlQuery<long>($"""
            INSERT dbo.VehicleFineChecks
                (VehicleId, Plate, RegisteredOwnerId, ObservedAt, FineCount, Total, Settlement, Actor)
            OUTPUT INSERTED.CheckId AS [Value]
            VALUES ({id}, {input.Plate}, {vehicle.OwnerID}, {next?.ObservedAt},
                {next?.Count}, {next?.Total}, {next?.Settlement}, {actor})
            """).ToListAsync(ct);
        if (outcome == Outcome.Alert)
        {
            var checkId = ids.Single();
            await db.ExecuteSqlAsync($"""
                INSERT dbo.VehicleFineAlerts (CheckId, PreviousCheckId)
                VALUES ({checkId}, {previous!.CheckId})
                """, ct);
        }
        await tx.CommitAsync(ct);
        return outcome;
    }

    public Task<List<CheckRow>> ChecksAsync(long before, CancellationToken ct) =>
        db.SqlQuery<CheckRow>($"""
            SELECT TOP (100) c.CheckId,c.VehicleId,c.Plate,c.CheckedAt,c.ObservedAt,
                c.FineCount,c.Total,c.Settlement,c.Actor,a.ResolvedAt,a.ResolvedBy,a.Notes,
                CASE WHEN c.ObservedAt IS NULL THEN 'failed'
                     WHEN a.CheckId IS NULL THEN 'recorded'
                     WHEN a.ResolvedAt IS NULL THEN 'pending'
                     ELSE 'resolved' END AS [Status]
            FROM dbo.VehicleFineChecks c
            LEFT JOIN dbo.VehicleFineAlerts a ON a.CheckId=c.CheckId
            WHERE c.CheckId < {before}
            ORDER BY c.CheckId DESC
            """).ToListAsync(ct);

    public Task<int> PendingCountAsync(CancellationToken ct) =>
        db.SqlQueryRaw<int>("SELECT COUNT(*) AS [Value] FROM dbo.VehicleFineAlerts WHERE ResolvedAt IS NULL")
            .SingleAsync(ct);

    public Task<List<AlertRow>> PendingAsync(long after, CancellationToken ct) =>
        db.SqlQuery<AlertRow>($"""
            SELECT TOP (100) c.CheckId,c.VehicleId,c.Plate,c.ObservedAt,c.FineCount,
                p.FineCount AS PreviousCount,c.Total,p.Total AS PreviousTotal,c.Settlement
            FROM dbo.VehicleFineAlerts a
            JOIN dbo.VehicleFineChecks c ON c.CheckId=a.CheckId
            JOIN dbo.VehicleFineChecks p ON p.CheckId=a.PreviousCheckId
            WHERE a.ResolvedAt IS NULL AND a.CheckId>{after}
            ORDER BY c.CheckId
            """).ToListAsync(ct);

    public async Task<bool> ResolveAsync(long checkId, string actor, string notes, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(notes) || notes.Length > 500 ||
            string.IsNullOrWhiteSpace(actor) || actor.Length > 128) return false;
        return await db.ExecuteSqlAsync($"""
            UPDATE dbo.VehicleFineAlerts SET ResolvedAt=SYSDATETIMEOFFSET(),
                ResolvedBy={actor}, Notes={notes.Trim()}
            WHERE CheckId={checkId} AND ResolvedAt IS NULL
            """, ct) == 1;
    }
}
