using System.Globalization;
using System.Text;
using Carrr.Application.DTOs;

namespace Carrr.Application.Services;

public static class ShareableReportService
{
    private static readonly CultureInfo Culture =
        CultureInfo.InvariantCulture;

    private static string Money(decimal amount) =>
        $"{amount.ToString("N2", Culture)} EGP";

    private static string FormatDate(DateOnly date) =>
        date.ToString("dd MMM yyyy", Culture);

    private static string Percentage(decimal? value) =>
        value.HasValue
            ? $"{value.Value.ToString("0.00", Culture)}%"
            : "N/A";

    private static string SafeText(string value) =>
        value.Replace("\r", " ")
             .Replace("\n", " ")
             .Replace("*", "")
             .Replace("_", "")
             .Replace("~", "")
             .Replace("`", "")
             .Trim();

    private static void AppendPeriod(
        StringBuilder text,
        ReportingPeriodDto period)
    {
        text.AppendLine(
            $"{FormatDate(period.PeriodStart)} - " +
            $"{FormatDate(period.PeriodEnd)}");

        text.AppendLine(
            $"Calendar days: {period.CalendarDays}");

        text.AppendLine(
            period.IsPartialPeriod
                ? "Period: In progress"
                : "Period: Complete");

        if (period.IsPartialPeriod)
        {
            text.AppendLine(
                $"Scheduled end: " +
                $"{FormatDate(period.ScheduledPeriodEnd)}");
        }

        text.AppendLine();
    }

    private static void AppendAttendance(
        StringBuilder text,
        PeriodAttendanceDto attendance)
    {
        text.AppendLine("*ATTENDANCE*");

        text.AppendLine(
            $"Recorded days: {attendance.RecordedDays}");

        text.AppendLine(
            $"Working days: {attendance.WorkedDays}");

        text.AppendLine(
            $"Off days: {attendance.OffDays}");

        text.AppendLine(
            $"Maintenance days: {attendance.MaintenanceDays}");

        text.AppendLine(
            $"Absent days: {attendance.AbsentDays}");

        text.AppendLine(
            $"Not recorded days: {attendance.NotRecordedDays}");

        text.AppendLine();
    }

    public static ShareableReportDto CreateFleetReport(
        PeriodFleetReportDto report)
    {
        ArgumentNullException.ThrowIfNull(report);

        var period = report.Period;
        var cash = report.CashFlow;
        var debt = report.Debt;

        var title =
            $"CARRR | {period.PeriodType.ToUpperInvariant()} " +
            "FLEET REPORT";

        var text = new StringBuilder();

        text.AppendLine($"*{title}*");
        text.AppendLine();

        AppendPeriod(text, period);

        text.AppendLine("*RENTAL PERFORMANCE*");

        text.AppendLine(
            $"Rent due: {Money(cash.RentDue)}");

        text.AppendLine(
            $"Rental collections: " +
            $"{Money(cash.RentalCollections)}");

        text.AppendLine(
            $"Driver rent shortfall: " +
            $"{Money(cash.DriverRentShortfall)}");

        text.AppendLine(
            $"Collection rate: " +
            $"{Percentage(cash.CollectionRate)}");

        text.AppendLine();

        text.AppendLine("*CASH FLOW*");

        text.AppendLine(
            $"Debt collections: " +
            $"{Money(cash.DebtCollections)}");

        text.AppendLine(
            $"Company refunds: " +
            $"{Money(cash.CompanyRefunds)}");

        text.AppendLine(
            $"Company maintenance paid: " +
            $"{Money(cash.MaintenancePaid)}");

        text.AppendLine(
            $"Other company expenses: " +
            $"{Money(cash.OtherExpensesPaid)}");

        text.AppendLine(
            $"Total company expenses: " +
            $"{Money(cash.TotalCompanyExpenses)}");

        text.AppendLine(
            $"Total cash inflows: " +
            $"{Money(cash.TotalCashInflows)}");

        text.AppendLine(
            $"Total cash outflows: " +
            $"{Money(cash.TotalCashOutflows)}");

        text.AppendLine(
            $"*Net cash flow: {Money(cash.NetCashFlow)}*");

        text.AppendLine();

        AppendAttendance(text, report.Attendance);

        text.AppendLine("*DEBT SUMMARY*");

        text.AppendLine(
            $"Opening driver receivables: " +
            $"{Money(debt.OpeningDriverReceivables)}");

        text.AppendLine(
            $"Opening company liabilities: " +
            $"{Money(debt.OpeningCompanyLiabilities)}");

        text.AppendLine(
            $"Closing driver receivables: " +
            $"{Money(debt.ClosingDriverReceivables)}");

        text.AppendLine(
            $"Closing company liabilities: " +
            $"{Money(debt.ClosingCompanyLiabilities)}");

        text.AppendLine(
            $"Closing net debt: " +
            $"{Money(debt.ClosingNetBalance)}");

        text.AppendLine(
            $"Net debt movement: " +
            $"{Money(debt.NetBalanceMovement)}");

        text.AppendLine();

        text.AppendLine("*VEHICLE PERFORMANCE*");

        text.AppendLine(
            $"Vehicles included: {report.Vehicles.Count}");

        text.AppendLine();

        foreach (var vehicle in report.Vehicles)
        {
            var name = SafeText(vehicle.VehicleName);

            text.AppendLine(
                $"*{name}*" +
                (vehicle.IsArchived ? " (Archived)" : ""));

            text.AppendLine(
                $"Rent due: {Money(vehicle.RentDue)}");

            text.AppendLine(
                $"Collected: " +
                $"{Money(vehicle.RentalCollections)}");

            text.AppendLine(
                $"Driver rent shortfall: " +
                $"{Money(vehicle.DriverRentShortfall)}");

            text.AppendLine(
                $"Company maintenance paid: " +
                $"{Money(vehicle.MaintenancePaid)}");

            text.AppendLine(
                $"Other company expenses: " +
                $"{Money(vehicle.OtherExpensesPaid)}");

            text.AppendLine(
                $"Net vehicle cash flow: " +
                $"{Money(vehicle.NetVehicleCashFlow)}");

            text.AppendLine(
                $"Working days: " +
                $"{vehicle.Attendance.WorkedDays}");

            text.AppendLine(
                $"Off days: " +
                $"{vehicle.Attendance.OffDays}");

            text.AppendLine(
                $"Not recorded days: " +
                $"{vehicle.Attendance.NotRecordedDays}");

            text.AppendLine();
        }

        text.AppendLine(
            "Vehicle cash flow excludes debt settlements.");

        text.AppendLine(
            "Net cash flow is not accounting profit.");

        text.AppendLine();

        text.AppendLine("_Generated by Carrr_");

        return new ShareableReportDto
        {
            Title = title,
            Scope = "fleet",
            Period = period,
            Text = text.ToString().TrimEnd()
        };
    }

    public static ShareableReportDto CreateVehicleReport(
        PeriodFleetReportDto report,
        int vehicleId)
    {
        ArgumentNullException.ThrowIfNull(report);

        if (vehicleId <= 0)
        {
            throw new ArgumentException(
                "Vehicle ID must be positive.",
                nameof(vehicleId));
        }

        var vehicle = report.Vehicles
            .SingleOrDefault(x => x.VehicleId == vehicleId)
            ?? throw new KeyNotFoundException(
                "Vehicle is not included in this reporting period.");

        var period = report.Period;

        var title =
            $"CARRR | {period.PeriodType.ToUpperInvariant()} " +
            "VEHICLE REPORT";

        var text = new StringBuilder();

        text.AppendLine($"*{title}*");
        text.AppendLine();

        text.AppendLine(
            $"Vehicle: {SafeText(vehicle.VehicleName)}");

        text.AppendLine(
            $"Status: {(vehicle.IsArchived ? "Archived" : "Not archived")}");

        text.AppendLine();

        AppendPeriod(text, period);

        decimal? collectionRate = vehicle.RentDue > 0
            ? Math.Round(
                vehicle.RentalCollections /
                vehicle.RentDue * 100m, 2)
            : null;

        text.AppendLine("*RENTAL PERFORMANCE*");

        text.AppendLine(
            $"Rent due: {Money(vehicle.RentDue)}");

        text.AppendLine(
            $"Rental collections: " +
            $"{Money(vehicle.RentalCollections)}");

        text.AppendLine(
            $"Driver rent shortfall: " +
            $"{Money(vehicle.DriverRentShortfall)}");

        text.AppendLine(
            $"Collection rate: " +
            $"{Percentage(collectionRate)}");

        text.AppendLine();

        text.AppendLine("*COMPANY EXPENSES*");

        text.AppendLine(
            $"Maintenance paid: " +
            $"{Money(vehicle.MaintenancePaid)}");

        text.AppendLine(
            $"Other expenses paid: " +
            $"{Money(vehicle.OtherExpensesPaid)}");

        text.AppendLine(
            $"Total company expenses: " +
            $"{Money(vehicle.MaintenancePaid + vehicle.OtherExpensesPaid)}");

        text.AppendLine();

        text.AppendLine("*CASH FLOW*");

        text.AppendLine(
            $"Cash inflows: " +
            $"{Money(vehicle.RentalCollections)}");

        text.AppendLine(
            $"Cash outflows: " +
            $"{Money(vehicle.MaintenancePaid + vehicle.OtherExpensesPaid)}");

        text.AppendLine(
            $"*Net vehicle cash flow: " +
            $"{Money(vehicle.NetVehicleCashFlow)}*");

        text.AppendLine();

        AppendAttendance(text, vehicle.Attendance);

        text.AppendLine(
            "Vehicle cash flow excludes debt settlements.");

        text.AppendLine(
            "Expenses reflect company payments during the period.");

        text.AppendLine(
            "Net cash flow is not accounting profit.");

        text.AppendLine();

        text.AppendLine("_Generated by Carrr_");

        return new ShareableReportDto
        {
            Title = title,
            Scope = "vehicle",
            Period = period,
            Text = text.ToString().TrimEnd()
        };
    }

    private static string DescribeDebtBalance(decimal balance)
    {
        if (balance > 0)
        {
            return $"Driver owes company: {Money(balance)}";
        }

        if (balance < 0)
        {
            return $"Company owes driver: {Money(Math.Abs(balance))}";
        }

        return $"Settled: {Money(0m)}";
    }

    public static ShareableReportDto CreateDriverReport(
        DriverPeriodReportingDto report)
    {
        ArgumentNullException.ThrowIfNull(report);

        var period = report.Period;

        var title =
            $"CARRR | {period.PeriodType.ToUpperInvariant()} " +
            "DRIVER REPORT";

        var text = new StringBuilder();

        text.AppendLine($"*{title}*");
        text.AppendLine();

        text.AppendLine(
            $"Driver: {SafeText(report.DriverName)}");

        text.AppendLine(
            $"Status: {(report.IsArchived ? "Archived" : "Not archived")}");

        text.AppendLine();

        AppendPeriod(text, period);

        text.AppendLine("*RENTAL PERFORMANCE*");

        text.AppendLine(
            $"Rent due: {Money(report.RentDue)}");

        text.AppendLine(
            $"Rental collections: " +
            $"{Money(report.RentalCollections)}");

        text.AppendLine(
            $"Driver rent shortfall: " +
            $"{Money(report.DriverRentShortfall)}");

        text.AppendLine(
            $"Collection rate: " +
            $"{Percentage(report.CollectionRate)}");

        text.AppendLine();

        AppendAttendance(text, report.Attendance);

        text.AppendLine("*DEBT ACTIVITY*");

        text.AppendLine(
            $"Opening balance: " +
            $"{DescribeDebtBalance(report.OpeningDebtBalance)}");

        text.AppendLine(
            $"Automatic rent adjustments: " +
            $"{Money(report.AutomaticRentAdjustments)}");

        text.AppendLine(
            $"Manual adjustments: " +
            $"{Money(report.ManualAdjustments)}");

        text.AppendLine(
            $"Debt payments received: " +
            $"{Money(report.DebtCollections)}");

        text.AppendLine(
            $"Company refunds paid: " +
            $"{Money(report.CompanyRefunds)}");

        text.AppendLine(
            $"Net debt movement: " +
            $"{Money(report.NetDebtMovement)}");

        text.AppendLine();

        text.AppendLine(
            $"*Closing balance: " +
            $"{DescribeDebtBalance(report.ClosingDebtBalance)}*");

        text.AppendLine();

        text.AppendLine(
            "Positive debt adjustments increase the amount owed to the company.");

        text.AppendLine(
            "Negative debt adjustments reduce the net amount owed to the company.");

        text.AppendLine(
            "Rental shortfall is not the same as outstanding debt.");

        text.AppendLine(
            "Closing balance reflects ledger activity through the report end date.");

        text.AppendLine();

        text.AppendLine("_Generated by Carrr_");

        return new ShareableReportDto
        {
            Title = title,
            Scope = "driver",
            Period = period,
            Text = text.ToString().TrimEnd()
        };
    }
}
