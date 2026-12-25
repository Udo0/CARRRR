using Carrr.Application.DTOs;
using Carrr.Application.Services;
using Xunit;

namespace Carrr.Tests;

public sealed class ShareableReportServiceTests
{
    private static ReportingPeriodDto CreatePeriod(
        string periodType = "weekly")
    {
        return ReportingPeriodService.Resolve(
            periodType,
            new DateOnly(2026, 12, 17),
            new DateOnly(2026, 12, 17));
    }

    private static PeriodFleetReportDto CreateFleet()
    {
        return new PeriodFleetReportDto
        {
            Period = CreatePeriod(),

            CashFlow = new PeriodCashFlowDto
            {
                RentDue = 3600m,
                RentalCollections = 3200m,
                DriverRentShortfall = 400m,
                DebtCollections = 1000m,
                CompanyRefunds = 200m,
                MaintenancePaid = 500m,
                OtherExpensesPaid = 100m
            },

            Attendance = new PeriodAttendanceDto
            {
                RecordedDays = 6,
                WorkedDays = 5,
                OffDays = 1
            },

            Debt = new PeriodDebtSummaryDto
            {
                OpeningDriverReceivables = 800m,
                ClosingDriverReceivables = 400m
            },

            Vehicles = new List<PeriodVehicleReportDto>
            {
                new()
                {
                    VehicleId = 1,
                    VehicleName = "Demo Vehicle 01",
                    RentDue = 3600m,
                    RentalCollections = 3200m,
                    DriverRentShortfall = 400m,
                    MaintenancePaid = 500m,
                    OtherExpensesPaid = 100m,

                    Attendance = new PeriodAttendanceDto
                    {
                        RecordedDays = 6,
                        WorkedDays = 5,
                        OffDays = 1
                    }
                }
            }
        };
    }

    private static DriverPeriodReportingDto CreateDriver()
    {
        return new DriverPeriodReportingDto
        {
            DriverId = 1,
            DriverName = "Demo Driver 01",
            Period = CreatePeriod(),

            RentDue = 3600m,
            RentalCollections = 3200m,
            DriverRentShortfall = 400m,

            OpeningDebtBalance = 800m,
            ClosingDebtBalance = 200m,

            AutomaticRentAdjustments = 400m,
            DebtCollections = 1000m,

            Attendance = new PeriodAttendanceDto
            {
                RecordedDays = 6,
                WorkedDays = 5,
                OffDays = 1
            }
        };
    }

    [Fact]
    public void FleetReport_ReturnsCorrectMetadata()
    {
        var result = ShareableReportService.CreateFleetReport(
            CreateFleet());

        Assert.Equal("fleet", result.Scope);
        Assert.Equal(
            "CARRR | WEEKLY FLEET REPORT",
            result.Title);

        Assert.Equal("weekly", result.Period.PeriodType);
    }

    [Fact]
    public void FleetReport_ContainsCorrectCashFlow()
    {
        var result = ShareableReportService.CreateFleetReport(
            CreateFleet());

        Assert.Contains(
            "Total cash inflows: 4,200.00 EGP",
            result.Text);

        Assert.Contains(
            "Total cash outflows: 800.00 EGP",
            result.Text);

        Assert.Contains(
            "*Net cash flow: 3,400.00 EGP*",
            result.Text);
    }

    [Fact]
    public void FleetReport_ContainsCorrectAttendance()
    {
        var result = ShareableReportService.CreateFleetReport(
            CreateFleet());

        Assert.Contains("Recorded days: 6", result.Text);
        Assert.Contains("Working days: 5", result.Text);
        Assert.Contains("Off days: 1", result.Text);
        Assert.Contains("Not recorded days: 0", result.Text);
    }

    [Fact]
    public void FleetReport_ContainsDebtBalances()
    {
        var result = ShareableReportService.CreateFleetReport(
            CreateFleet());

        Assert.Contains(
            "Opening driver receivables: 800.00 EGP",
            result.Text);

        Assert.Contains(
            "Closing driver receivables: 400.00 EGP",
            result.Text);

        Assert.Contains(
            "Net debt movement: -400.00 EGP",
            result.Text);
    }

    [Fact]
    public void FleetReport_ContainsVehiclePerformance()
    {
        var result = ShareableReportService.CreateFleetReport(
            CreateFleet());

        Assert.Contains("Vehicles included: 1", result.Text);
        Assert.Contains("Demo Vehicle 01", result.Text);

        Assert.Contains(
            "Net vehicle cash flow: 2,600.00 EGP",
            result.Text);
    }

    [Fact]
    public void FleetReport_IdentifiesPartialPeriod()
    {
        var result = ShareableReportService.CreateFleetReport(
            CreateFleet());

        Assert.Contains(
            "12 Dec 2026 - 17 Dec 2026",
            result.Text);

        Assert.Contains("Calendar days: 6", result.Text);
        Assert.Contains("Period: In progress", result.Text);
        Assert.Contains("Scheduled end: 18 Dec 2026", result.Text);
    }

    [Fact]
    public void FleetReport_IdentifiesCompletePeriod()
    {
        var fleet = CreateFleet();

        fleet.Period = ReportingPeriodService.Resolve(
            "weekly",
            new DateOnly(2026, 12, 10),
            new DateOnly(2026, 12, 17));

        var result = ShareableReportService.CreateFleetReport(
            fleet);

        Assert.Contains("Period: Complete", result.Text);
        Assert.DoesNotContain("Scheduled end:", result.Text);
    }

    [Fact]
    public void FleetReport_SupportsMonthlyPeriod()
    {
        var fleet = CreateFleet();

        fleet.Period = CreatePeriod("monthly");

        var result = ShareableReportService.CreateFleetReport(
            fleet);

        Assert.Equal(
            "CARRR | MONTHLY FLEET REPORT",
            result.Title);

        Assert.Contains(
            "01 Dec 2026 - 17 Dec 2026",
            result.Text);
    }

    [Fact]
    public void FleetReport_HandlesEmptyData()
    {
        var result = ShareableReportService.CreateFleetReport(
            new PeriodFleetReportDto
            {
                Period = CreatePeriod()
            });

        Assert.Contains("Vehicles included: 0", result.Text);
        Assert.Contains("Collection rate: N/A", result.Text);
        Assert.Contains("Net cash flow: 0.00 EGP", result.Text);
    }

    [Fact]
    public void FleetReport_HandlesNegativeCashFlow()
    {
        var fleet = CreateFleet();

        fleet.CashFlow = new PeriodCashFlowDto
        {
            MaintenancePaid = 1250.75m
        };

        var result = ShareableReportService.CreateFleetReport(
            fleet);

        Assert.Contains(
            "*Net cash flow: -1,250.75 EGP*",
            result.Text);
    }

    [Fact]
    public void VehicleReport_ReturnsCorrectMetadata()
    {
        var result = ShareableReportService.CreateVehicleReport(
            CreateFleet(), 1);

        Assert.Equal("vehicle", result.Scope);

        Assert.Equal(
            "CARRR | WEEKLY VEHICLE REPORT",
            result.Title);

        Assert.Contains(
            "Vehicle: Demo Vehicle 01",
            result.Text);
    }

    [Fact]
    public void VehicleReport_ContainsCorrectFinancialValues()
    {
        var result = ShareableReportService.CreateVehicleReport(
            CreateFleet(), 1);

        Assert.Contains(
            "Collection rate: 88.89%",
            result.Text);

        Assert.Contains(
            "Total company expenses: 600.00 EGP",
            result.Text);

        Assert.Contains(
            "*Net vehicle cash flow: 2,600.00 EGP*",
            result.Text);
    }

    [Fact]
    public void VehicleReport_ExcludesFleetDebtSettlements()
    {
        var result = ShareableReportService.CreateVehicleReport(
            CreateFleet(), 1);

        Assert.DoesNotContain("Debt collections:", result.Text);
        Assert.DoesNotContain("Company refunds:", result.Text);

        Assert.Contains(
            "Vehicle cash flow excludes debt settlements.",
            result.Text);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void VehicleReport_RejectsInvalidId(int vehicleId)
    {
        Assert.Throws<ArgumentException>(() =>
            ShareableReportService.CreateVehicleReport(
                CreateFleet(), vehicleId));
    }

    [Fact]
    public void VehicleReport_RejectsMissingVehicle()
    {
        Assert.Throws<KeyNotFoundException>(() =>
            ShareableReportService.CreateVehicleReport(
                CreateFleet(), 999));
    }

    [Fact]
    public void VehicleReport_IdentifiesArchivedVehicle()
    {
        var fleet = CreateFleet();

        fleet.Vehicles.Single().IsArchived = true;

        var result = ShareableReportService.CreateVehicleReport(
            fleet, 1);

        Assert.Contains("Status: Archived", result.Text);
    }

    [Fact]
    public void VehicleReport_SanitizesFormattingCharacters()
    {
        var fleet = CreateFleet();

        fleet.Vehicles.Single().VehicleName =
            "Demo*Vehicle_\r\n01~`";

        var result = ShareableReportService.CreateVehicleReport(
            fleet, 1);

        Assert.Contains(
            "Vehicle: DemoVehicle  01",
            result.Text);

        Assert.DoesNotContain("Demo*Vehicle_", result.Text);
    }

    [Fact]
    public void DriverReport_ReturnsCorrectMetadata()
    {
        var result = ShareableReportService.CreateDriverReport(
            CreateDriver());

        Assert.Equal("driver", result.Scope);

        Assert.Equal(
            "CARRR | WEEKLY DRIVER REPORT",
            result.Title);

        Assert.Contains("Driver: Demo Driver 01", result.Text);
    }

    [Fact]
    public void DriverReport_ContainsCorrectDebtActivity()
    {
        var result = ShareableReportService.CreateDriverReport(
            CreateDriver());

        Assert.Contains(
            "Automatic rent adjustments: 400.00 EGP",
            result.Text);

        Assert.Contains(
            "Debt payments received: 1,000.00 EGP",
            result.Text);

        Assert.Contains(
            "Net debt movement: -600.00 EGP",
            result.Text);

        Assert.Contains(
            "Closing balance: Driver owes company: 200.00 EGP",
            result.Text);
    }

    [Theory]
    [InlineData(250, "Driver owes company: 250.00 EGP")]
    [InlineData(-250, "Company owes driver: 250.00 EGP")]
    [InlineData(0, "Settled: 0.00 EGP")]
    public void DriverReport_DescribesDebtDirection(
        int balance,
        string expected)
    {
        var driver = CreateDriver();

        driver.ClosingDebtBalance = balance;

        var result = ShareableReportService.CreateDriverReport(
            driver);

        Assert.Contains(
            $"Closing balance: {expected}",
            result.Text);
    }

    [Fact]
    public void DriverReport_HandlesZeroRent()
    {
        var driver = CreateDriver();

        driver.RentDue = 0m;
        driver.RentalCollections = 0m;
        driver.DriverRentShortfall = 0m;

        var result = ShareableReportService.CreateDriverReport(
            driver);

        Assert.Contains("Collection rate: N/A", result.Text);
    }

    [Fact]
    public void DriverReport_IdentifiesArchivedDriver()
    {
        var driver = CreateDriver();

        driver.IsArchived = true;

        var result = ShareableReportService.CreateDriverReport(
            driver);

        Assert.Contains("Status: Archived", result.Text);
    }

    [Fact]
    public void DriverReport_SanitizesFormattingCharacters()
    {
        var driver = CreateDriver();

        driver.DriverName = "Demo*Driver_\r\n01~`";

        var result = ShareableReportService.CreateDriverReport(
            driver);

        Assert.Contains(
            "Driver: DemoDriver  01",
            result.Text);

        Assert.DoesNotContain("Demo*Driver_", result.Text);
    }

    [Fact]
    public void DriverReport_DistinguishesShortfallFromDebt()
    {
        var result = ShareableReportService.CreateDriverReport(
            CreateDriver());

        Assert.Contains(
            "Rental shortfall is not the same as outstanding debt.",
            result.Text);
    }

    [Fact]
    public void AllReports_RejectNullInput()
    {
        Assert.Throws<ArgumentNullException>(() =>
            ShareableReportService.CreateFleetReport(null!));

        Assert.Throws<ArgumentNullException>(() =>
            ShareableReportService.CreateVehicleReport(null!, 1));

        Assert.Throws<ArgumentNullException>(() =>
            ShareableReportService.CreateDriverReport(null!));
    }

    [Fact]
    public void AllReports_ContainCarrrFooter()
    {
        var fleet = CreateFleet();

        var reports = new[]
        {
            ShareableReportService.CreateFleetReport(fleet),
            ShareableReportService.CreateVehicleReport(fleet, 1),
            ShareableReportService.CreateDriverReport(CreateDriver())
        };

        foreach (var report in reports)
        {
            Assert.EndsWith(
                "_Generated by Carrr_",
                report.Text);
        }
    }

    [Fact]
    public void VehicleReport_ExcludesOtherVehiclesAndFleetTotals()
    {
        var fleet = CreateFleet();

        fleet.Vehicles = new List<PeriodVehicleReportDto>
        {
            fleet.Vehicles.Single(),
            new()
            {
                VehicleId = 2,
                VehicleName = "Synthetic Vehicle 02",
                RentDue = 98765m,
                RentalCollections = 98765m
            }
        };

        fleet.CashFlow = new PeriodCashFlowDto
        {
            RentalCollections = 101965m
        };

        var report = ShareableReportService
            .CreateVehicleReport(fleet, 1);

        Assert.Equal("vehicle", report.Scope);
        Assert.Contains("Demo Vehicle 01", report.Text);

        Assert.DoesNotContain("Synthetic Vehicle 02", report.Text);
        Assert.DoesNotContain("98,765.00", report.Text);
        Assert.DoesNotContain("101,965.00", report.Text);
        Assert.DoesNotContain("Closing driver receivables", report.Text);
    }
}
