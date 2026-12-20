using System;
using System.Collections.Generic;
using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using System.Threading.Tasks;
using Carrr.Application.DTOs;
using Carrr.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;
using Xunit;

namespace Carrr.Tests;

internal static class CarrrTestToken
{
    public static string Create(
        bool expired = false,
        string? audience = null)
    {
        var key = new SymmetricSecurityKey(
            Encoding.UTF8.GetBytes(CarrrApiFactory.TestKey));

        var credentials = new SigningCredentials(
            key,
            SecurityAlgorithms.HmacSha256);

        var now = DateTime.UtcNow;

        var claims = new[]
        {
            new Claim(
                ClaimTypes.NameIdentifier,
                "9901"),

            new Claim(
                ClaimTypes.Name,
                "Synthetic Test Owner"),

            new Claim(
                ClaimTypes.Role,
                "Owner"),

            new Claim(
                JwtRegisteredClaimNames.Jti,
                Guid.NewGuid().ToString())
        };

        var token = new JwtSecurityToken(
            issuer: CarrrApiFactory.TestIssuer,
            audience: audience ?? CarrrApiFactory.TestAudience,
            claims: claims,
            notBefore: expired
                ? now.AddHours(-2)
                : now.AddMinutes(-1),
            expires: expired
                ? now.AddHours(-1)
                : now.AddMinutes(15),
            signingCredentials: credentials);

        return new JwtSecurityTokenHandler()
            .WriteToken(token);
    }
}

public sealed class ExpenseApiAuthenticationTests
    : IClassFixture<CarrrApiFactory>
{
    private readonly CarrrApiFactory _factory;

    public ExpenseApiAuthenticationTests(
        CarrrApiFactory factory)
    {
        _factory = factory;
    }

    private HttpClient CreateClient(
        bool expired = false,
        string? audience = null)
    {
        using var scope = _factory.Services.CreateScope();

        var db = scope.ServiceProvider
            .GetRequiredService<CarrrDbContext>();

        var connection = db.Database.GetDbConnection();

        Assert.Equal("CarrrDB_Test", connection.Database);
        Assert.Equal(
            new Microsoft.Data.SqlClient.SqlConnectionStringBuilder(
                CarrrApiFactory.TestConnection).DataSource,
            connection.DataSource);

        var client = _factory.CreateApiClient();

        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue(
                "Bearer",
                CarrrTestToken.Create(expired, audience));

        return client;
    }

    [ExpenseDatabaseFact]
    public async Task API05_ValidOwnerToken()
    {
        using var client = CreateClient();

        using var response =
            await client.GetAsync("/api/expenses");

        Assert.Equal(
            HttpStatusCode.OK,
            response.StatusCode);
    }

    [ExpenseDatabaseFact]
    public async Task API06_ExpenseResponseContract()
    {
        using var client = CreateClient();

        using var response =
            await client.GetAsync("/api/expenses");

        Assert.Equal(
            HttpStatusCode.OK,
            response.StatusCode);

        var expenses = await response.Content
            .ReadFromJsonAsync<List<ExpenseDto>>();

        Assert.NotNull(expenses);
        Assert.NotEmpty(expenses);

        foreach (var expense in expenses)
        {
            Assert.True(expense.ExpenseId > 0);
            Assert.True(expense.VehicleId > 0);
            Assert.True(expense.TotalAmount > 0);
            Assert.True(expense.TotalPaid >= 0);

            Assert.Equal(
                expense.TotalAmount - expense.TotalPaid,
                expense.RemainingAmount);

            Assert.Equal(
                expense.TotalAmount - expense.TotalAllocated,
                expense.UnallocatedAmount);
        }
    }

    [ExpenseDatabaseFact]
    public async Task API07_MissingExpenseReturns404()
    {
        using var client = CreateClient();

        using var response =
            await client.GetAsync(
                "/api/expenses/-999999");

        Assert.Equal(
            HttpStatusCode.NotFound,
            response.StatusCode);
    }

    [ExpenseDatabaseFact]
    public async Task API08_ExpiredTokenIsRejected()
    {
        using var client = CreateClient(expired: true);

        using var response =
            await client.GetAsync("/api/expenses");

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);
    }

    [ExpenseDatabaseFact]
    public async Task API09_WrongAudienceIsRejected()
    {
        using var client = CreateClient(
            audience: "Synthetic.InvalidAudience");

        using var response =
            await client.GetAsync("/api/expenses");

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);
    }
}
