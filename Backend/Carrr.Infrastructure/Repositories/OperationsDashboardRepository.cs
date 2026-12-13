using Carrr.Application.DTOs;
using Carrr.Application.Interfaces;
using Carrr.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Carrr.Infrastructure.Repositories;

public sealed class OperationsDashboardRepository
    : IOperationsDashboardRepository
{
    private readonly CarrrDbContext _context;

    public OperationsDashboardRepository(
        CarrrDbContext context)
    {
        _context = context;
    }

    public async Task<IReadOnlyList<VehicleStatusDto>>
        GetVehicleStatusAsync(
            CancellationToken ct = default)
    {
        var now = DateTime.Now;
        var today = DateOnly.FromDateTime(now);
        var warningDate = today.AddDays(30);

        return await _context.Database
            .SqlQuery<VehicleStatusDto>($"""
                SELECT
                    v.VehicleID AS VehicleId,
                    CONCAT(v.Brand, ' ', v.Model)
                        AS VehicleName,

                    a.DriverID AS DriverId,
                    d.FullName AS DriverName,
                    r.AgreementID AS AgreementId,
                    r.DailyRent,
                    r.WeeklyOffDay,
                    v.LicenseExpiryDate,

                    CASE
                        WHEN v.LicenseExpiryDate IS NULL
                            THEN 'Unknown'
                        WHEN v.LicenseExpiryDate < {today}
                            THEN 'Expired'
                        WHEN v.LicenseExpiryDate <= {warningDate}
                            THEN 'Expiring Soon'
                        ELSE 'Valid'
                    END AS LicenseStatus,

                    CASE
                        WHEN a.AssignmentID IS NULL
                            THEN 'Unassigned'
                        WHEN r.AgreementID IS NULL
                            THEN 'No Active Agreement'
                        ELSE 'Assigned'
                    END AS AssignmentStatus,

                    CASE
                        WHEN dr.DailyRecordID IS NOT NULL
                            THEN dr.DayStatus
                        WHEN a.AssignmentID IS NULL
                            THEN 'Unassigned'
                        WHEN r.AgreementID IS NULL
                            THEN 'No Active Agreement'
                        ELSE 'Not Recorded'
                    END AS TodayStatus,

                    COALESCE(b.ManualBalance, 0)
                        AS DriverBalance,

                    CASE
                        WHEN b.ManualBalance > 1000
                            THEN 'Red'
                        WHEN b.ManualBalance > 0
                            THEN 'Yellow'
                        ELSE 'None'
                    END AS DebtAlert

                FROM dbo.Vehicles v

                LEFT JOIN dbo.DriverAssignments a
                    ON a.VehicleID = v.VehicleID
                    AND a.StartDateTime <= {now}
                    AND (
                        a.EndDateTime IS NULL
                        OR a.EndDateTime >= {now}
                    )

                LEFT JOIN dbo.Drivers d
                    ON d.DriverID = a.DriverID

                LEFT JOIN dbo.RentalAgreements r
                    ON r.AssignmentID = a.AssignmentID
                    AND r.StartDate <= {today}
                    AND (
                        r.EndDate IS NULL
                        OR r.EndDate >= {today}
                    )

                LEFT JOIN dbo.VehicleDailyRecords dr
                    ON dr.VehicleID = v.VehicleID
                    AND dr.RecordDate = {today}

                LEFT JOIN dbo.vw_DriverManualBalances b
                    ON b.DriverID = a.DriverID
                """)
            .OrderBy(x => x.VehicleId)
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<WeeklyAttendanceDto>>
        GetAttendanceAsync(
            DateOnly from,
            DateOnly to,
            CancellationToken ct = default)
    {
        return await _context.Database
            .SqlQuery<WeeklyAttendanceDto>($"""
                SELECT
                    k.DriverID AS DriverId,
                    d.FullName AS DriverName,
                    k.VehicleID AS VehicleId,
                    CONCAT(v.Brand, ' ', v.Model)
                        AS VehicleName,
                    k.WeekStart,

                    CAST(k.CoveredDays AS int)
                        AS CoveredDays,
                    CAST(k.WorkedDays AS int)
                        AS WorkedDays,
                    CAST(k.NotRecordedDays AS int)
                        AS NotRecordedDays,
                    CAST(k.AbsentDays AS int)
                        AS AbsentDays,
                    CAST(k.OffDays AS int)
                        AS OffDays,
                    CAST(k.MaintenanceDays AS int)
                        AS MaintenanceDays,
                    CAST(k.ExpectedWorkingDays AS int)
                        AS ExpectedWorkingDays,

                    COALESCE(k.TargetCompletionRate, 0)
                        AS TargetCompletionRate

                FROM dbo.fn_WeeklyAttendanceKPIs(
                    {from}, {to}
                ) k

                INNER JOIN dbo.Drivers d
                    ON d.DriverID = k.DriverID

                INNER JOIN dbo.Vehicles v
                    ON v.VehicleID = k.VehicleID
                """)
            .OrderByDescending(x => x.WeekStart)
            .ThenBy(x => x.VehicleId)
            .ToListAsync(ct);
    }
}