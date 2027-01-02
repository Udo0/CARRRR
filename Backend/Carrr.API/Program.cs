using Carrr.TrafficMonitor;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using Carrr.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Carrr.Application.Interfaces;
using Carrr.Infrastructure.Repositories;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.IdentityModel.Tokens;
using System.Text;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddOpenApi();

// Database
var connectionString =
    builder.Configuration.GetConnectionString("CarrrDB")
    ?? throw new InvalidOperationException(
        "CarrrDB connection string is missing.");

builder.Services.AddDbContext<CarrrDbContext>(options =>
    options.UseSqlServer(connectionString));

builder.Services.AddSingleton<TimeProvider>(TimeProvider.System);
builder.Services.AddScoped(sp => new TrafficStore(
    sp.GetRequiredService<CarrrDbContext>().Database, sp.GetRequiredService<TimeProvider>()));
if (builder.Configuration.GetValue<bool>("Traffic:Enabled") &&
    builder.Services.Any(service => service.ServiceType == typeof(ITrafficProvider)))
    builder.Services.AddHostedService<TrafficWorker>();

// Repositories
builder.Services.AddScoped<IVehicleRepository, VehicleRepository>();
builder.Services.AddScoped<IAssignmentRepository, AssignmentRepository>();
builder.Services.AddScoped<IAgreementRepository, AgreementRepository>();
builder.Services.AddScoped<IDriverRepository, DriverRepository>();
builder.Services.AddScoped<IDailyRecordRepository, DailyRecordRepository>();
builder.Services.AddScoped<IDebtRepository, DebtRepository>();
builder.Services.AddScoped<IExpenseRepository, ExpenseRepository>();
builder.Services.AddScoped<IDashboardRepository, DashboardRepository>();
builder.Services.AddScoped<IReportingRepository, ReportingRepository>();

builder.Services.AddScoped<
    IOperationsDashboardRepository,
    OperationsDashboardRepository>();

builder.Services.AddScoped<
    IRevenueForecastRepository,
    RevenueForecastRepository>();

// JWT Configuration
var jwtKey = builder.Configuration["Jwt:Key"]
    ?? throw new InvalidOperationException("JWT key is missing.");

var jwtIssuer = builder.Configuration["Jwt:Issuer"]
    ?? throw new InvalidOperationException("JWT issuer is missing.");

var jwtAudience = builder.Configuration["Jwt:Audience"]
    ?? throw new InvalidOperationException("JWT audience is missing.");

if (Encoding.UTF8.GetByteCount(jwtKey) < 32)
    throw new InvalidOperationException("JWT key is too short.");

// Authentication
builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters =
            new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidateAudience = true,
                ValidateLifetime = true,
                ValidateIssuerSigningKey = true,

                ValidIssuer = jwtIssuer,
                ValidAudience = jwtAudience,

                IssuerSigningKey = new SymmetricSecurityKey(
                    Encoding.UTF8.GetBytes(jwtKey)),

                ValidAlgorithms = new[]
                {
                    SecurityAlgorithms.HmacSha256
                },

                ClockSkew = TimeSpan.Zero
            };
    });

// Protect all endpoints by default
builder.Services.AddAuthorization(options =>
{
    options.FallbackPolicy =
        new AuthorizationPolicyBuilder()
            .RequireAuthenticatedUser()
            .RequireRole("Owner")
            .Build();
});

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = 429;

    options.AddPolicy("login", context =>
        RateLimitPartition.GetFixedWindowLimiter(
            context.Connection.RemoteIpAddress?.ToString()
                ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 5,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true
            }));
});

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.Use(async (context, next) =>
{
    if (context.Request.Path.StartsWithSegments(
        "/api", StringComparison.OrdinalIgnoreCase))
    {
        context.Response.OnStarting(() =>
        {
            context.Response.Headers.CacheControl = "no-store";
            return Task.CompletedTask;
        });
    }

    await next(context);
});

app.UseHttpsRedirection();

var serveFrontend = app.Environment.WebRootFileProvider
    .GetFileInfo("index.html").Exists;

var frontendFiles = new StaticFileOptions
{
    OnPrepareResponse = context =>
    {
        context.Context.Response.Headers.CacheControl = "no-cache";
    }
};

if (serveFrontend)
{
    app.UseWhen(
        context => !context.Request.Path.StartsWithSegments(
            "/api", StringComparison.OrdinalIgnoreCase),
        branch => branch.UseStaticFiles(frontendFiles));
}

app.UseRouting();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

if (serveFrontend)
{
    app.MapFallback("/api/{**path}", () => Results.NotFound())
        .RequireAuthorization();

    app.MapFallbackToFile("index.html", frontendFiles)
        .AllowAnonymous();
}

app.Run();
