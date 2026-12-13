namespace Carrr.Application.DTOs;

public sealed class VehicleStatusDto
{
    public int VehicleId { get; set; }
    public string VehicleName { get; set; } = "";
    public int? DriverId { get; set; }
    public string? DriverName { get; set; }
    public int? AgreementId { get; set; }
    public decimal? DailyRent { get; set; }
    public string? WeeklyOffDay { get; set; }
    public DateOnly? LicenseExpiryDate { get; set; }
    public string LicenseStatus { get; set; } = "";
    public string AssignmentStatus { get; set; } = "";
    public string TodayStatus { get; set; } = "";
    public decimal DriverBalance { get; set; }
    public string DebtAlert { get; set; } = "";
}

public sealed class WeeklyAttendanceDto
{
    public int DriverId { get; set; }
    public string DriverName { get; set; } = "";
    public int VehicleId { get; set; }
    public string VehicleName { get; set; } = "";
    public DateOnly WeekStart { get; set; }

    public int CoveredDays { get; set; }
    public int WorkedDays { get; set; }
    public int NotRecordedDays { get; set; }
    public int AbsentDays { get; set; }
    public int OffDays { get; set; }
    public int MaintenanceDays { get; set; }
    public int ExpectedWorkingDays { get; set; }
    public decimal TargetCompletionRate { get; set; }
}