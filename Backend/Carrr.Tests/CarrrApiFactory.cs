using System;
using System.Collections.Generic;
using System.Security.Cryptography;
using Carrr.API.Controllers;
using Carrr.Infrastructure.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Carrr.Tests;

public sealed class CarrrApiFactory
    : WebApplicationFactory<ExpensesController>
{
    public const string TestDatabase = "CarrrDB_Test";

    public const string TestConnection =
        "Server=(local);" +
        "Database=CarrrDB_Test;" +
        "Integrated Security=True;" +
        "Encrypt=True;" +
        "TrustServerCertificate=True;" +
        "Connect Timeout=10;" +
        "Application Name=CarrrApiIntegrationTests;";

    public const string TestIssuer = "Carrr.IntegrationTests";

    public const string TestAudience = "Carrr.TestClient";

    internal static readonly string TestKey =
        Convert.ToBase64String(
            RandomNumberGenerator.GetBytes(64));

    protected override void ConfigureWebHost(
        IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");

        builder.UseSetting(
            "ConnectionStrings:CarrrDB",
            TestConnection);

        builder.UseSetting("Jwt:Key", TestKey);
        builder.UseSetting("Jwt:Issuer", TestIssuer);
        builder.UseSetting("Jwt:Audience", TestAudience);

        builder.ConfigureAppConfiguration((_, configuration) =>
        {
            configuration.AddInMemoryCollection(
                new Dictionary<string, string?>
                {
                    ["ConnectionStrings:CarrrDB"] = TestConnection,
                    ["Jwt:Key"] = TestKey,
                    ["Jwt:Issuer"] = TestIssuer,
                    ["Jwt:Audience"] = TestAudience
                });
        });

        builder.ConfigureServices(services =>
        {
            services.RemoveAll<CarrrDbContext>();

            services.RemoveAll<
                DbContextOptions<CarrrDbContext>>();

            services.RemoveAll<
                IDbContextOptionsConfiguration<CarrrDbContext>>();

            services.AddDbContext<CarrrDbContext>(options =>
            {
                options.UseSqlServer(
                    TestConnection,
                    sql => sql.CommandTimeout(20));
            });
        });
    }

    public HttpClient CreateApiClient()
    {
        return CreateClient(
            new WebApplicationFactoryClientOptions
            {
                BaseAddress = new Uri("https://localhost"),
                AllowAutoRedirect = false,
                HandleCookies = false
            });
    }
}
