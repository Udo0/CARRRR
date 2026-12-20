using System;
using System.Net;
using System.Net.Http.Headers;
using System.Threading.Tasks;
using Carrr.Infrastructure.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Carrr.Tests;

public sealed class ApiEnvironmentTests
    : IClassFixture<CarrrApiFactory>
{
    private readonly CarrrApiFactory _factory;

    public ApiEnvironmentTests(CarrrApiFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public void API01_TestServerStarts()
    {
        using var client = _factory.CreateApiClient();

        var environment = _factory.Services
            .GetRequiredService<IWebHostEnvironment>();

        Assert.Equal(
            "Testing",
            environment.EnvironmentName);

        Assert.Equal(
            "https",
            client.BaseAddress?.Scheme);
    }

    [Fact]
    public void API02_DatabaseAndJwtIsolation()
    {
        using var scope =
            _factory.Services.CreateScope();

        var db = scope.ServiceProvider
            .GetRequiredService<CarrrDbContext>();

        var configuration = scope.ServiceProvider
            .GetRequiredService<IConfiguration>();

        var connection =
            db.Database.GetDbConnection();

        Assert.Equal(
            CarrrApiFactory.TestDatabase,
            connection.Database);

        Assert.Equal(
            new Microsoft.Data.SqlClient.SqlConnectionStringBuilder(
                CarrrApiFactory.TestConnection).DataSource,
            connection.DataSource);

        Assert.True(
            CarrrApiFactory.TestConnection ==
            configuration.GetConnectionString("CarrrDB"),
            "Test database configuration was not applied.");

        Assert.Equal(
            CarrrApiFactory.TestIssuer,
            configuration["Jwt:Issuer"]);

        Assert.Equal(
            CarrrApiFactory.TestAudience,
            configuration["Jwt:Audience"]);

        Assert.True(
            configuration["Jwt:Key"] ==
            CarrrApiFactory.TestKey,
            "Test JWT configuration was not applied.");
    }

    [Fact]
    public async Task API03_AnonymousRequestIsRejected()
    {
        using var client = _factory.CreateApiClient();

        using var response =
            await client.GetAsync("/api/expenses");

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);
    }

    [Fact]
    public async Task API04_InvalidTokenIsRejected()
    {
        using var client = _factory.CreateApiClient();

        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue(
                "Bearer",
                "invalid.synthetic.token");

        using var response =
            await client.GetAsync("/api/expenses");

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);
    }
}
