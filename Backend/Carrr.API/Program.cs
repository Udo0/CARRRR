using Carrr.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Carrr.Application.Interfaces;
using Carrr.Infrastructure.Repositories;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddOpenApi();

var connectionString =
    builder.Configuration.GetConnectionString("CarrrDB")
    ?? throw new InvalidOperationException(
        "CarrrDB connection string is missing.");

builder.Services.AddDbContext<CarrrDbContext>(options =>
    options.UseSqlServer(connectionString));

builder.Services.AddScoped<IVehicleRepository, VehicleRepository>();
builder.Services.AddScoped<IAssignmentRepository, AssignmentRepository>();
builder.Services.AddScoped<IAgreementRepository, AgreementRepository>();
builder.Services.AddScoped<IDriverRepository, DriverRepository>();
builder.Services.AddScoped<IDailyRecordRepository, DailyRecordRepository>();
builder.Services.AddScoped<IDebtRepository, DebtRepository>();
builder.Services.AddScoped<IExpenseRepository, ExpenseRepository>();
builder.Services.AddScoped<IDashboardRepository, DashboardRepository>();
builder.Services.AddScoped<IOperationsDashboardRepository,
    OperationsDashboardRepository>();
builder.Services.AddScoped<
    IRevenueForecastRepository,
    RevenueForecastRepository>();
var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseHttpsRedirection();
app.MapControllers();

app.Run();