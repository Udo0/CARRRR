USE CarrrDB_Test;
GO
SET NOCOUNT ON;
IF OBJECT_ID(N'dbo.vw_FleetDashboard',N'V') IS NULL THROW 51100,'Missing fleet dashboard',1;
IF OBJECT_ID(N'dbo.fn_DriverAttendance',N'IF') IS NULL THROW 51101,'Missing attendance function',1;
IF OBJECT_ID(N'dbo.fn_WeeklyAttendanceKPIs',N'IF') IS NULL THROW 51102,'Missing weekly KPI function',1;
IF (SELECT COUNT(*) FROM dbo.fn_DriverAttendance('20261212','20261218') WHERE DriverID=1 AND VehicleID=1)<>7
 THROW 51103,'Expected seven covered vehicle days',1;
IF NOT EXISTS (SELECT 1 FROM dbo.fn_WeeklyAttendanceKPIs('20261212','20261218') WHERE DriverID=1 AND VehicleID=1 AND ExpectedWorkingDays=6 AND CoveredDays=7)
 THROW 51104,'Weekly target mismatch',1;
IF EXISTS (SELECT 1 FROM dbo.fn_DriverAttendance('20261218','20261212')) THROW 51105,'Invalid range returned rows',1;
SELECT * FROM dbo.fn_DriverAttendance('20261212','20261218');
SELECT * FROM dbo.fn_WeeklyAttendanceKPIs('20261212','20261218');
SELECT * FROM dbo.vw_MonthlyVehicleFinancials;
SELECT * FROM dbo.vw_FleetDashboard;
SELECT * FROM dbo.vw_DriverManualBalances;
PRINT 'PASS: Reporting release smoke tests. No data changed.';
GO
