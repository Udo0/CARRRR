using Carrr.Infrastructure.Persistence;
using Carrr.TrafficMonitor;
using Microsoft.EntityFrameworkCore;

namespace Carrr.Tests;

public class TrafficMonitorTests
{
    private static readonly DateTimeOffset Now = new(2025, 1, 2, 2, 0, 0, TimeSpan.Zero);
    private static readonly Reading First = new(Now.AddDays(-1), 3, 80000, 0);

    [Fact]
    public void ValidateSnapshots()
    {
        Outcome Check(Reading next) => Comparison.Decide(First, next, Now);
        Assert.Equal(Outcome.Baseline, Comparison.Decide(null, First, Now));
        Assert.Equal(Outcome.Duplicate, Check(First));
        Assert.Equal(Outcome.Conflict, Check(First with { Count = 7 }));
        Assert.Equal(Outcome.Stale, Check(First with { ObservedAt = Now.AddDays(-2) }));
        Assert.Equal(Outcome.Invalid, Check(new(Now, null, 0, 0)));
        Assert.Equal(Outcome.Invalid, Check(new(Now, 0, -1, 0)));
        Assert.Equal(Outcome.Invalid, Check(new(Now.AddMinutes(1), 0, 0, 0)));
        Assert.Equal(Outcome.Recorded, Check(new(Now, 3, 80000, 500)));
        Assert.Equal(Outcome.Recorded, Check(new(Now, 0, 0, 0)));
        Assert.Equal(Outcome.Alert, Check(new(Now, 4, 90000, 0)));
    }

    [Fact]
    public void CairoScheduleHonorsSummerAndWinter()
    {
        foreach (var atFour in new[] { Now, Now.AddMonths(6).AddHours(-1) })
        {
            Assert.Null(TrafficWorker.Due(atFour.AddMinutes(-1), null));
            var day = TrafficWorker.Due(atFour, null);
            Assert.NotNull(day);
            Assert.Null(TrafficWorker.Due(atFour.AddHours(2), day));
        }
    }

    [Fact]
    public void FleetReplayRaisesOnlyTwelveAlerts()
    {
        int alerts = 0, failures = 0;
        for (int i = 0; i < 500; i++)
        {
            Reading next = new(Now, i >= 495 ? null : i < 6 ? 4 : 3,
                i < 6 ? 70000 : i < 12 ? 90000 : 80000, 0);
            var result = Comparison.Decide(First, next, Now);
            if (result == Outcome.Invalid) { failures++; continue; }
            if (result == Outcome.Alert) alerts++;
            Assert.Equal(Outcome.Duplicate, Comparison.Decide(next, next, Now));
        }
        Assert.Equal(12, alerts);
        Assert.Equal(5, failures);
    }

    [Fact]
    public async Task SqlRoundTrip()
    {
        var connection = Environment.GetEnvironmentVariable("CARRR_TEST_SQL_CONNECTION");
        if (string.IsNullOrEmpty(connection)) return;
        var options = new DbContextOptionsBuilder<CarrrDbContext>().UseSqlServer(connection).Options;
        await using var db = new CarrrDbContext(options);
        Assert.Equal("CarrrDB_Test", db.Database.GetDbConnection().Database);
        Assert.Equal("CarrrDB_Test", (await db.Database.SqlQueryRaw<string>("SELECT DB_NAME() AS [Value]").ToListAsync()).Single());
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (root != null && !File.Exists(Path.Combine(root.FullName, "Backend", "Carrr.slnx")))
            root = root.Parent;
        var migration = await File.ReadAllTextAsync(Path.Combine(root!.FullName, "Database", "Migrations", "TrafficMonitor.sql"));
        await db.Database.ExecuteSqlRawAsync(migration);
        await db.Database.ExecuteSqlRawAsync(migration);
        var plate = "TEST-" + Guid.NewGuid().ToString("N")[..12];
        var id = (await db.Database.SqlQuery<int>($"""
            SET NOCOUNT ON;
            DECLARE @ids TABLE (VehicleID int);
            INSERT dbo.Vehicles (Brand,Model,VehicleYear,ChassisNumber,EngineNumber,LicensePlate,LicenseExpiryDate,OwnershipType)
            OUTPUT INSERTED.VehicleID INTO @ids
            VALUES ('Test','Synthetic',2024,{plate},{plate},{plate},'20300101','Company-Owned');
            SELECT VehicleID AS [Value] FROM @ids;
            """).ToListAsync()).Single();
        var store = new TrafficStore(db.Database, TimeProvider.System);
        var ct = CancellationToken.None;
        Task<Outcome> Save(Reading? r) => store.RecordAsync(new(id,plate,r), "test", ct);
        Assert.Equal(Outcome.Baseline, await Save(First));
        Assert.Equal(Outcome.Invalid, await Save(null));
        Reading increase = new(Now, 4, 70000, 0);
        Assert.Equal(Outcome.Alert, await Save(increase));
        Assert.Equal(Outcome.Duplicate, await Save(increase));
        var alert = Assert.Single(await store.PendingAsync(0, ct), a => a.VehicleId == id);
        Assert.Equal(-10000L, alert.Difference);
        Assert.Equal(1, alert.CountChange);
        Assert.True(await store.PendingCountAsync(ct) > 0);
        Assert.True(await store.ResolveAsync(alert.CheckId, "test", "Reviewed", ct));
        Assert.False(await store.ResolveAsync(alert.CheckId, "other", "Overwrite", ct));
        var checks = (await store.ChecksAsync(long.MaxValue, ct)).Where(x => x.VehicleId == id).ToList();
        Assert.Equal(new[] { "resolved", "failed", "recorded" }, checks.Select(x => x.Status));
        Assert.Equal("test", checks[0].ResolvedBy);
        Assert.Equal("Reviewed", checks[0].Notes);
        Assert.Null(checks[1].Total);
        Assert.DoesNotContain(await store.PendingAsync(0, ct), a => a.VehicleId == id);
    }
}
