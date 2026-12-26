using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Carrr.Application.DTOs;
using Carrr.Infrastructure.Persistence;
using Carrr.Infrastructure.Persistence.Models;
using Carrr.Infrastructure.Repositories;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Xunit;

namespace Carrr.Tests;

public sealed class ExpenseDatabaseFactAttribute : FactAttribute
{
    public ExpenseDatabaseFactAttribute()
    {
        if (Environment.GetEnvironmentVariable(
            "CARRR_RUN_EXPENSE_INTEGRATION") != "1")
        {
            Skip = "Requires explicit local SQL Server integration testing.";
        }
    }
}

public sealed partial class ExpenseIdempotencyIntegrationTests
{
    private static readonly string ConnectionString = CarrrApiFactory.TestConnection;

    private readonly string _tag =
        "CARRR_TEST_" + Guid.NewGuid().ToString("N");

    private int _vehicleId;

    private static CarrrDbContext CreateContext(
        IInterceptor? interceptor = null)
    {
        var options =
            new DbContextOptionsBuilder<CarrrDbContext>();

        options.UseSqlServer(
            ConnectionString,
            sql => sql.CommandTimeout(20));

        if (interceptor is not null)
        {
            options.AddInterceptors(interceptor);
        }

        return new CarrrDbContext(options.Options);
    }

    private static async Task VerifyDatabase(
        CarrrDbContext db)
    {
        await db.Database.OpenConnectionAsync();

        var connection = db.Database.GetDbConnection();

        if (!string.Equals(
            connection.Database,
            "CarrrDB_Test",
            StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException(
                "Integration test database protection triggered.");
        }

        await using var command = connection.CreateCommand();

        command.CommandText = """
            IF DB_NAME() <> N'CarrrDB_Test'
                THROW 51800, 'Unexpected database.', 1;

            IF OBJECT_ID(N'dbo.ExpenseRequests', N'U') IS NULL
                THROW 51801, 'ExpenseRequests missing.', 1;

            IF EXISTS
            (
                SELECT 1
                FROM
                (
                    VALUES
                        (N'dbo.VehicleExpenses'),
                        (N'dbo.VehicleExpensePayments'),
                        (N'dbo.VehicleExpenseAllocations'),
                        (N'dbo.ExpenseRequests')
                ) AS t(TableName)
                CROSS JOIN
                (
                    VALUES
                        (N'SELECT'),
                        (N'INSERT'),
                        (N'DELETE')
                ) AS p(PermissionName)
                WHERE ISNULL(
                    HAS_PERMS_BY_NAME(
                        t.TableName,
                        'OBJECT',
                        p.PermissionName
                    ), 0
                ) <> 1
            )
                THROW 51802, 'Test permissions insufficient.', 1;

            IF ISNULL(HAS_PERMS_BY_NAME(
                N'dbo.VehicleExpenses',
                'OBJECT',
                'UPDATE'
            ), 0) <> 1
                THROW 51803, 'Expense update permission missing.', 1;
            """;

        await command.ExecuteNonQueryAsync();
    }

    private async Task RunTest(Func<Task> test)
    {
        await using (var db = CreateContext())
        {
            await VerifyDatabase(db);

            _vehicleId = await db.Vehicles
                .AsNoTracking()
                .OrderBy(v => v.VehicleId)
                .Select(v => v.VehicleId)
                .FirstAsync();

            Assert.True(_vehicleId > 0);

            Assert.False(await db.VehicleExpenses
                .AnyAsync(e => e.Notes == _tag));
        }

        try
        {
            await test();
        }
        finally
        {
            await Cleanup();
        }
    }

    private async Task Cleanup()
    {
        await using var db = CreateContext();

        await VerifyDatabase(db);

        await using var transaction =
            await db.Database.BeginTransactionAsync();

        await db.Database.ExecuteSqlInterpolatedAsync(
            $"""
            DELETE p
            FROM dbo.VehicleExpensePayments p
            INNER JOIN dbo.VehicleExpenses e
                ON e.ExpenseID = p.ExpenseID
            WHERE e.Notes = {_tag}
              AND p.Notes = {_tag};
            """);

        await db.Database.ExecuteSqlInterpolatedAsync(
            $"""
            DELETE a
            FROM dbo.VehicleExpenseAllocations a
            INNER JOIN dbo.VehicleExpenses e
                ON e.ExpenseID = a.ExpenseID
            WHERE e.Notes = {_tag}
              AND a.Notes = {_tag};
            """);

        await db.Database.ExecuteSqlInterpolatedAsync(
            $"""
            DELETE r
            FROM dbo.ExpenseRequests r
            INNER JOIN dbo.VehicleExpenses e
                ON e.ExpenseID = r.ExpenseID
            WHERE e.Notes = {_tag};
            """);

        await db.Database.ExecuteSqlInterpolatedAsync(
            $"""
            DELETE FROM dbo.VehicleExpenses
            WHERE Notes = {_tag}
              AND VehicleID = {_vehicleId};
            """);

        Assert.False(await db.VehicleExpenses
            .AnyAsync(e => e.Notes == _tag));

        await transaction.CommitAsync();
    }

    private ExpenseRequest Expense(
        Guid requestId,
        decimal amount = 1500m)
    {
        return new ExpenseRequest
        {
            RequestId = requestId,
            VehicleId = _vehicleId,
            ExpenseDate =
                DateOnly.FromDateTime(DateTime.Today.AddDays(-1)),
            ExpenseCategory = "Oil Change",
            Description = "Synthetic integration expense",
            TotalAmount = amount,
            Notes = _tag
        };
    }

    private ExpensePaymentRequest Payment(
        Guid requestId,
        decimal amount = 500m)
    {
        return new ExpensePaymentRequest
        {
            RequestId = requestId,
            PaymentDateTime =
                DateTime.Today.AddDays(-1).AddHours(12),
            PaidByParty = "Company",
            Amount = amount,
            PaymentMethod = "Cash",
            Notes = _tag
        };
    }

    private ExpenseAllocationRequest Allocation(
        Guid requestId,
        decimal amount = 250m)
    {
        return new ExpenseAllocationRequest
        {
            RequestId = requestId,
            ResponsibleParty = "Company",
            Amount = amount,
            Notes = _tag
        };
    }

    private static async Task<T> Execute<T>(
        Func<ExpenseRepository, Task<T>> operation,
        IInterceptor? interceptor = null)
    {
        await using var db = CreateContext(interceptor);

        await VerifyDatabase(db);

        return await operation(new ExpenseRepository(db));
    }

    private Task<ExpenseDto> CreateExpense(
        Guid requestId,
        decimal amount = 1500m)
    {
        var request = Expense(requestId, amount);

        return Execute(repo => repo.CreateAsync(request));
    }

    private static async Task AssertConflict(
        Func<Task> action)
    {
        var error = await Assert.ThrowsAsync<ExpenseException>(
            action);

        Assert.Equal(409, error.StatusCode);

        Assert.Contains(
            "Request ID was already used",
            error.Message);
    }

    private async Task VerifyCounts(
        int expenses,
        int payments,
        int allocations,
        int requests)
    {
        await using var db = CreateContext();

        await VerifyDatabase(db);

        var ids = db.VehicleExpenses
            .Where(e => e.Notes == _tag)
            .Select(e => e.ExpenseId);

        Assert.Equal(expenses, await ids.CountAsync());

        Assert.Equal(
            payments,
            await db.VehicleExpensePayments
                .CountAsync(p => ids.Contains(p.ExpenseId)));

        Assert.Equal(
            allocations,
            await db.VehicleExpenseAllocations
                .CountAsync(a => ids.Contains(a.ExpenseId)));

        Assert.Equal(
            requests,
            await db.ExpenseRequests
                .CountAsync(r => ids.Contains(r.ExpenseId)));
    }

    [ExpenseDatabaseFact]
    public Task E01_CreateReplay()
        => RunTest(async () =>
        {
            var key = Guid.NewGuid();

            var first = await CreateExpense(key);
            var replay = await CreateExpense(key);

            Assert.Equal(first.ExpenseId, replay.ExpenseId);

            await VerifyCounts(1, 0, 0, 1);
        });

    [ExpenseDatabaseFact]
    public Task E02_UpdateReplay()
        => RunTest(async () =>
        {
            var expense = await CreateExpense(Guid.NewGuid());

            var request = Expense(Guid.NewGuid(), 1800m);

            var first = await Execute(repo =>
                repo.UpdateAsync(expense.ExpenseId, request));

            var replay = await Execute(repo =>
                repo.UpdateAsync(expense.ExpenseId, request));

            Assert.NotNull(first);
            Assert.NotNull(replay);
            Assert.Equal(1800m, replay.TotalAmount);

            await VerifyCounts(1, 0, 0, 2);
        });

    [ExpenseDatabaseFact]
    public Task PaymentTodayInCairo_PartialFullAndReplay()
        => RunTest(async () =>
        {
            var cairoToday = ExpenseBusinessDate.Today(DateTime.UtcNow);
            var expenseRequest = Expense(Guid.NewGuid());
            expenseRequest.ExpenseDate = cairoToday;
            var expense = await Execute(repo => repo.CreateAsync(expenseRequest));

            var first = Payment(Guid.NewGuid(), 500m);
            first.PaymentDateTime = cairoToday.ToDateTime(new TimeOnly(23, 59));
            var partial = await Execute(repo =>
                repo.AddPaymentAsync(expense.ExpenseId, first));
            Assert.NotNull(partial);
            Assert.Equal(500m, partial.TotalPaid);

            var second = Payment(Guid.NewGuid(), 1000m);
            second.PaymentDateTime = first.PaymentDateTime;
            var paid = await Execute(repo =>
                repo.AddPaymentAsync(expense.ExpenseId, second));
            Assert.NotNull(paid);
            Assert.Equal(1500m, paid.TotalPaid);
            Assert.Equal(0m, paid.RemainingAmount);

            var replay = await Execute(repo =>
                repo.AddPaymentAsync(expense.ExpenseId, second));
            Assert.NotNull(replay);
            Assert.Equal(1500m, replay.TotalPaid);
            await VerifyCounts(1, 2, 0, 3);
        });

    [ExpenseDatabaseFact]
    public Task RejectsFutureAndBeforeExpenseDates()
        => RunTest(async () =>
        {
            var cairoToday = ExpenseBusinessDate.Today(DateTime.UtcNow);
            var expenseRequest = Expense(Guid.NewGuid());
            expenseRequest.ExpenseDate = cairoToday;
            var expense = await Execute(repo => repo.CreateAsync(expenseRequest));

            foreach (var (date, message) in new[]
            {
                (cairoToday.AddDays(2), "Invalid payment date."),
                (cairoToday.AddDays(-1), "Payment date cannot be before expense date.")
            })
            {
                var request = Payment(Guid.NewGuid());
                request.PaymentDateTime = date.ToDateTime(TimeOnly.MinValue);
                var error = await Assert.ThrowsAsync<ExpenseException>(() =>
                    Execute(repo => repo.AddPaymentAsync(expense.ExpenseId, request)));
                Assert.Equal(400, error.StatusCode);
                Assert.Equal(message, error.Message);
            }

            await VerifyCounts(1, 0, 0, 1);
        });

    [ExpenseDatabaseFact]
    public Task E03_PaymentReplay()
        => RunTest(async () =>
        {
            var expense = await CreateExpense(Guid.NewGuid());

            var request = Payment(Guid.NewGuid());

            await Execute(repo =>
                repo.AddPaymentAsync(expense.ExpenseId, request));

            var replay = await Execute(repo =>
                repo.AddPaymentAsync(expense.ExpenseId, request));

            Assert.NotNull(replay);
            Assert.Equal(500m, replay.TotalPaid);

            await VerifyCounts(1, 1, 0, 2);
        });

    [ExpenseDatabaseFact]
    public Task E04_AllocationReplay()
        => RunTest(async () =>
        {
            var expense = await CreateExpense(Guid.NewGuid());

            var request = Allocation(Guid.NewGuid());

            await Execute(repo =>
                repo.AddAllocationAsync(expense.ExpenseId, request));

            var replay = await Execute(repo =>
                repo.AddAllocationAsync(expense.ExpenseId, request));

            Assert.NotNull(replay);
            Assert.Equal(250m, replay.TotalAllocated);

            await VerifyCounts(1, 0, 1, 2);
        });

    [ExpenseDatabaseFact]
    public Task E05_DifferentAmountConflict()
        => RunTest(async () =>
        {
            var key = Guid.NewGuid();

            await CreateExpense(key, 1500m);

            await AssertConflict(async () =>
            {
                await CreateExpense(key, 1500.01m);
            });

            await VerifyCounts(1, 0, 0, 1);
        });

    [ExpenseDatabaseFact]
    public Task E06_DifferentOperationConflict()
        => RunTest(async () =>
        {
            var key = Guid.NewGuid();

            var expense = await CreateExpense(key);

            await AssertConflict(async () =>
            {
                await Execute(repo =>
                    repo.AddPaymentAsync(
                        expense.ExpenseId,
                        Payment(key)));
            });

            await VerifyCounts(1, 0, 0, 1);
        });

    [ExpenseDatabaseFact]
    public Task E07_DifferentTargetConflict()
        => RunTest(async () =>
        {
            var first = await CreateExpense(Guid.NewGuid());

            var second = await CreateExpense(Guid.NewGuid());

            var request = Payment(Guid.NewGuid());

            await Execute(repo =>
                repo.AddPaymentAsync(first.ExpenseId, request));

            await AssertConflict(async () =>
            {
                await Execute(repo =>
                    repo.AddPaymentAsync(
                        second.ExpenseId,
                        request));
            });

            await VerifyCounts(2, 1, 0, 3);
        });

    [ExpenseDatabaseFact]
    public Task E08_EmptyRequestId()
        => RunTest(async () =>
        {
            var error =
                await Assert.ThrowsAsync<ExpenseException>(
                    () => CreateExpense(Guid.Empty));

            Assert.Equal(400, error.StatusCode);

            await VerifyCounts(0, 0, 0, 0);
        });

    [ExpenseDatabaseFact]
    public Task E09_ConcurrentCreateRequests()
        => RunTest(async () =>
        {
            var key = Guid.NewGuid();

            var gate = new TaskCompletionSource<bool>(
                TaskCreationOptions.RunContinuationsAsynchronously);

            var ready = new TaskCompletionSource<bool>(
                TaskCreationOptions.RunContinuationsAsynchronously);

            var count = 0;

            async Task<ExpenseDto> Worker()
            {
                return await Execute(async repo =>
                {
                    if (Interlocked.Increment(ref count) == 2)
                    {
                        ready.TrySetResult(true);
                    }

                    await gate.Task.WaitAsync(
                        TimeSpan.FromSeconds(15));

                    return await repo.CreateAsync(Expense(key));
                });
            }

            var first = Worker();
            var second = Worker();

            try
            {
                await ready.Task.WaitAsync(
                    TimeSpan.FromSeconds(15));
            }
            finally
            {
                gate.TrySetResult(true);
                await Task.WhenAll(first, second);
            }

            var results = await Task.WhenAll(first, second);

            Assert.Equal(
                results[0].ExpenseId,
                results[1].ExpenseId);

            await VerifyCounts(1, 0, 0, 1);
        });

    private sealed class SimulatedFailureException
        : Exception
    {
    }

    private sealed class RejectRequestLogInterceptor
        : SaveChangesInterceptor
    {
        public bool Triggered { get; private set; }

        public override ValueTask<InterceptionResult<int>>
            SavingChangesAsync(
                DbContextEventData eventData,
                InterceptionResult<int> result,
                CancellationToken cancellationToken = default)
        {
            var db = eventData.Context;

            if (db != null &&
                db.ChangeTracker
                    .Entries<ExpenseRequestLog>()
                    .Any(e => e.State == EntityState.Added))
            {
                Triggered = true;

                throw new SimulatedFailureException();
            }

            return ValueTask.FromResult(result);
        }
    }

    [ExpenseDatabaseFact]
    public Task E10_TransactionRollback()
        => RunTest(async () =>
        {
            var interceptor =
                new RejectRequestLogInterceptor();

            var key = Guid.NewGuid();

            await Assert.ThrowsAsync<SimulatedFailureException>(
                () => Execute(
                    repo => repo.CreateAsync(Expense(key)),
                    interceptor));

            Assert.True(interceptor.Triggered);

            await VerifyCounts(0, 0, 0, 0);

            await using var db = CreateContext();

            await VerifyDatabase(db);

            Assert.False(await db.ExpenseRequests
                .AnyAsync(r => r.RequestId == key));
        });

    [ExpenseDatabaseFact]
    public Task E11_HistoricalReplayPreservesLatestUpdate()
        => RunTest(async () =>
        {
            var expense = await CreateExpense(Guid.NewGuid());

            var oldRequest = Expense(Guid.NewGuid(), 1800m);

            var newRequest = Expense(Guid.NewGuid(), 2200m);

            await Execute(repo =>
                repo.UpdateAsync(
                    expense.ExpenseId,
                    oldRequest));

            await Execute(repo =>
                repo.UpdateAsync(
                    expense.ExpenseId,
                    newRequest));

            var replay = await Execute(repo =>
                repo.UpdateAsync(
                    expense.ExpenseId,
                    oldRequest));

            Assert.NotNull(replay);
            Assert.Equal(2200m, replay.TotalAmount);

            await VerifyCounts(1, 0, 0, 3);
        });

    [ExpenseDatabaseFact]
    public Task E12_FinancialIntegrity()
        => RunTest(async () =>
        {
            var expense = await CreateExpense(Guid.NewGuid());

            var payment = Payment(Guid.NewGuid(), 500m);

            var allocation = Allocation(Guid.NewGuid(), 250m);

            await Execute(repo =>
                repo.AddPaymentAsync(
                    expense.ExpenseId,
                    payment));

            await Execute(repo =>
                repo.AddPaymentAsync(
                    expense.ExpenseId,
                    payment));

            await Execute(repo =>
                repo.AddAllocationAsync(
                    expense.ExpenseId,
                    allocation));

            await Execute(repo =>
                repo.AddAllocationAsync(
                    expense.ExpenseId,
                    allocation));

            var result = await Execute(repo =>
                repo.GetByIdAsync(expense.ExpenseId));

            Assert.NotNull(result);

            Assert.Equal(1500m, result.TotalAmount);
            Assert.Equal(500m, result.TotalPaid);
            Assert.Equal(500m, result.CompanyPaid);
            Assert.Equal(1000m, result.RemainingAmount);
            Assert.Equal(250m, result.TotalAllocated);
            Assert.Equal(1250m, result.UnallocatedAmount);

            await VerifyCounts(1, 1, 1, 3);
        });
}
