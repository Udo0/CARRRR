using System;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Threading.Tasks;
using Carrr.Application.DTOs;
using Carrr.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Carrr.Tests;

public sealed partial class ExpenseIdempotencyIntegrationTests
{
    private Task RunHttpTest(
        Func<HttpClient, Task> test,
        bool authenticated = true)
    {
        return RunTest(async () =>
        {
            using var factory = new CarrrApiFactory();

            using var client = factory.CreateApiClient();

            using (var scope = factory.Services.CreateScope())
            {
                var db = scope.ServiceProvider
                    .GetRequiredService<CarrrDbContext>();

                var connection = db.Database.GetDbConnection();

                Assert.Equal(
                    "CarrrDB_Test",
                    connection.Database);

                Assert.Equal(
            new Microsoft.Data.SqlClient.SqlConnectionStringBuilder(
                CarrrApiFactory.TestConnection).DataSource,
            connection.DataSource);

                await VerifyDatabase(db);
            }

            if (authenticated)
            {
                client.DefaultRequestHeaders.Authorization =
                    new AuthenticationHeaderValue(
                        "Bearer",
                        CarrrTestToken.Create());
            }

            await test(client);
        });
    }

    private static async Task<ExpenseDto> ReadExpense(
        HttpResponseMessage response,
        HttpStatusCode expected)
    {
        Assert.Equal(expected, response.StatusCode);

        var expense = await response.Content
            .ReadFromJsonAsync<ExpenseDto>();

        Assert.NotNull(expense);

        return expense;
    }

    private async Task<ExpenseDto> CreateThroughApi(
        HttpClient client,
        ExpenseRequest request)
    {
        using var response = await client.PostAsJsonAsync(
            "/api/expenses",
            request);

        return await ReadExpense(
            response,
            HttpStatusCode.Created);
    }


    [ExpenseDatabaseFact]
    public Task API06_ExpenseResponseContract()
        => RunHttpTest(async client =>
        {
            var created = await CreateThroughApi(
                client, Expense(Guid.NewGuid()));

            using var payment = await client.PostAsJsonAsync(
                $"/api/expenses/{created.ExpenseId}/payments",
                Payment(Guid.NewGuid()));

            await ReadExpense(payment, HttpStatusCode.OK);

            using var allocation = await client.PostAsJsonAsync(
                $"/api/expenses/{created.ExpenseId}/allocations",
                Allocation(Guid.NewGuid()));

            await ReadExpense(allocation, HttpStatusCode.OK);

            using var response = await client.GetAsync("/api/expenses");

            Assert.Equal(HttpStatusCode.OK, response.StatusCode);

            var expenses = await response.Content
                .ReadFromJsonAsync<List<ExpenseDto>>();

            Assert.NotNull(expenses);

            var expense = Assert.Single(expenses,
                item => item.ExpenseId == created.ExpenseId);

            Assert.Equal(created.VehicleId, expense.VehicleId);
            Assert.Equal(1500m, expense.TotalAmount);
            Assert.Equal(500m, expense.TotalPaid);
            Assert.Equal(250m, expense.TotalAllocated);
            Assert.Equal(1000m, expense.RemainingAmount);
            Assert.Equal(1250m, expense.UnallocatedAmount);

            await VerifyCounts(1, 1, 1, 3);
        });

    [ExpenseDatabaseFact]
    public Task API10_CreateExpenseReplay()
        => RunHttpTest(async client =>
        {
            var request = Expense(Guid.NewGuid());

            var first = await CreateThroughApi(
                client, request);

            var replay = await CreateThroughApi(
                client, request);

            Assert.Equal(
                first.ExpenseId,
                replay.ExpenseId);

            Assert.Equal(1500m, replay.TotalAmount);

            await VerifyCounts(1, 0, 0, 1);
        });

    [ExpenseDatabaseFact]
    public Task API11_UpdateExpenseReplay()
        => RunHttpTest(async client =>
        {
            var expense = await CreateThroughApi(
                client,
                Expense(Guid.NewGuid()));

            var update = Expense(Guid.NewGuid(), 1800m);

            var url = $"/api/expenses/{expense.ExpenseId}";

            using var first = await client.PutAsJsonAsync(
                url, update);

            await ReadExpense(first, HttpStatusCode.OK);

            using var second = await client.PutAsJsonAsync(
                url, update);

            var result = await ReadExpense(
                second,
                HttpStatusCode.OK);

            Assert.Equal(1800m, result.TotalAmount);

            await VerifyCounts(1, 0, 0, 2);
        });

    [ExpenseDatabaseFact]
    public Task API12_PaymentReplay()
        => RunHttpTest(async client =>
        {
            var expense = await CreateThroughApi(
                client,
                Expense(Guid.NewGuid()));

            var payment = Payment(Guid.NewGuid(), 500m);

            var url =
                $"/api/expenses/{expense.ExpenseId}/payments";

            using var first = await client.PostAsJsonAsync(
                url, payment);

            await ReadExpense(first, HttpStatusCode.OK);

            using var second = await client.PostAsJsonAsync(
                url, payment);

            var result = await ReadExpense(
                second,
                HttpStatusCode.OK);

            Assert.Equal(500m, result.TotalPaid);
            Assert.Equal(1000m, result.RemainingAmount);
            Assert.Single(result.Payments);

            await VerifyCounts(1, 1, 0, 2);
        });

    [ExpenseDatabaseFact]
    public Task API13_AllocationReplay()
        => RunHttpTest(async client =>
        {
            var expense = await CreateThroughApi(
                client,
                Expense(Guid.NewGuid()));

            var allocation = Allocation(Guid.NewGuid(), 250m);

            var url =
                $"/api/expenses/{expense.ExpenseId}/allocations";

            using var first = await client.PostAsJsonAsync(
                url, allocation);

            await ReadExpense(first, HttpStatusCode.OK);

            using var second = await client.PostAsJsonAsync(
                url, allocation);

            var result = await ReadExpense(
                second,
                HttpStatusCode.OK);

            Assert.Equal(250m, result.TotalAllocated);
            Assert.Equal(1250m, result.UnallocatedAmount);
            Assert.Single(result.Allocations);

            await VerifyCounts(1, 0, 1, 2);
        });

    [ExpenseDatabaseFact]
    public Task API14_DifferentAmountConflict()
        => RunHttpTest(async client =>
        {
            var key = Guid.NewGuid();

            await CreateThroughApi(
                client,
                Expense(key, 1500m));

            using var response = await client.PostAsJsonAsync(
                "/api/expenses",
                Expense(key, 1500.01m));

            Assert.Equal(
                HttpStatusCode.Conflict,
                response.StatusCode);

            var body = await response.Content
                .ReadAsStringAsync();

            Assert.Contains(
                "Request ID was already used",
                body);

            await VerifyCounts(1, 0, 0, 1);
        });

    [ExpenseDatabaseFact]
    public Task API15_DifferentOperationConflict()
        => RunHttpTest(async client =>
        {
            var key = Guid.NewGuid();

            var expense = await CreateThroughApi(
                client,
                Expense(key));

            using var response = await client.PostAsJsonAsync(
                $"/api/expenses/{expense.ExpenseId}/payments",
                Payment(key));

            Assert.Equal(
                HttpStatusCode.Conflict,
                response.StatusCode);

            await VerifyCounts(1, 0, 0, 1);
        });

    [ExpenseDatabaseFact]
    public Task API16_EmptyRequestId()
        => RunHttpTest(async client =>
        {
            using var response = await client.PostAsJsonAsync(
                "/api/expenses",
                Expense(Guid.Empty));

            Assert.Equal(
                HttpStatusCode.BadRequest,
                response.StatusCode);

            await VerifyCounts(0, 0, 0, 0);
        });

    [ExpenseDatabaseFact]
    public Task API17_UnauthorizedFinancialWrite()
        => RunHttpTest(async client =>
        {
            using var response = await client.PostAsJsonAsync(
                "/api/expenses",
                Expense(Guid.NewGuid()));

            Assert.Equal(
                HttpStatusCode.Unauthorized,
                response.StatusCode);

            await VerifyCounts(0, 0, 0, 0);
        }, authenticated: false);

    [ExpenseDatabaseFact]
    public Task API18_ConcurrentHttpRequests()
        => RunHttpTest(async client =>
        {
            var request = Expense(Guid.NewGuid());

            var first = CreateThroughApi(client, request);

            var second = CreateThroughApi(client, request);

            var results = await Task.WhenAll(first, second);

            Assert.Equal(
                results[0].ExpenseId,
                results[1].ExpenseId);

            await VerifyCounts(1, 0, 0, 1);
        });

    [ExpenseDatabaseFact]
    public Task API19_FinalFinancialIntegrity()
        => RunHttpTest(async client =>
        {
            var expense = await CreateThroughApi(
                client,
                Expense(Guid.NewGuid(), 1500m));

            var url = $"/api/expenses/{expense.ExpenseId}";

            var payment = Payment(Guid.NewGuid(), 500m);

            var allocation = Allocation(
                Guid.NewGuid(), 250m);

            for (var i = 0; i < 2; i++)
            {
                using var paymentResponse =
                    await client.PostAsJsonAsync(
                        url + "/payments",
                        payment);

                Assert.Equal(
                    HttpStatusCode.OK,
                    paymentResponse.StatusCode);

                using var allocationResponse =
                    await client.PostAsJsonAsync(
                        url + "/allocations",
                        allocation);

                Assert.Equal(
                    HttpStatusCode.OK,
                    allocationResponse.StatusCode);
            }

            using var response = await client.GetAsync(url);

            var result = await ReadExpense(
                response,
                HttpStatusCode.OK);

            Assert.Equal(1500m, result.TotalAmount);
            Assert.Equal(500m, result.TotalPaid);
            Assert.Equal(500m, result.CompanyPaid);
            Assert.Equal(1000m, result.RemainingAmount);
            Assert.Equal(250m, result.TotalAllocated);
            Assert.Equal(1250m, result.UnallocatedAmount);

            Assert.Single(result.Payments);
            Assert.Single(result.Allocations);

            await VerifyCounts(1, 1, 1, 3);
        });

    [ExpenseDatabaseFact]
    public Task API20_MissingRequestId()
        => RunHttpTest(async client =>
        {
            var request = Expense(Guid.NewGuid());
            request.RequestId = null;

            using var response = await client.PostAsJsonAsync(
                "/api/expenses", request);

            Assert.Equal(
                HttpStatusCode.BadRequest, response.StatusCode);

            await VerifyCounts(0, 0, 0, 0);
        });
}
