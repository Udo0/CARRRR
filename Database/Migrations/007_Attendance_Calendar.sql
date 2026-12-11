-- Migration 007: calendar coverage through an explicit reporting date.
-- Fixed off days follow the agreement; flexible weeks reserve one off day
-- per seven covered days (partial weeks provisionally count all covered days).
CREATE OR ALTER FUNCTION dbo.fn_DriverAttendance(@From date,@Through date)
RETURNS TABLE
AS RETURN
(
 WITH Days AS (
 SELECT DATEADD(day,CONVERT(int,value),@From) AS RecordDate
 FROM GENERATE_SERIES(0,CASE WHEN @Through>=@From THEN DATEDIFF(day,@From,@Through) ELSE -1 END,1)
 ), Coverage AS (
 SELECT a.DriverID,a.VehicleID,g.AgreementID,d.RecordDate,g.WeeklyOffDay,
 DATEADD(day,-((DATEDIFF(day,CONVERT(date,'19000106'),d.RecordDate)%7+7)%7),d.RecordDate) WeekStart,
 CASE ((DATEDIFF(day,CONVERT(date,'19000101'),d.RecordDate)%7+7)%7)
 WHEN 0 THEN N'Monday' WHEN 1 THEN N'Tuesday' WHEN 2 THEN N'Wednesday'
 WHEN 3 THEN N'Thursday' WHEN 4 THEN N'Friday' WHEN 5 THEN N'Saturday' ELSE N'Sunday' END DayName
 FROM Days d JOIN dbo.RentalAgreements g ON d.RecordDate>=g.StartDate AND (g.EndDate IS NULL OR d.RecordDate<=g.EndDate)
 JOIN dbo.DriverAssignments a ON a.AssignmentID=g.AssignmentID AND d.RecordDate>=CONVERT(date,a.StartDateTime)
 AND (a.EndDateTime IS NULL OR d.RecordDate<=CONVERT(date,a.EndDateTime))
 )
 SELECT c.DriverID,c.VehicleID,c.AgreementID,c.RecordDate,c.WeekStart,c.WeeklyOffDay,
 COALESCE(r.DayStatus,N'Not Recorded') DayStatus,
 CASE WHEN c.WeeklyOffDay=N'Not Fixed' THEN NULL WHEN c.WeeklyOffDay=c.DayName THEN 0 ELSE 1 END ScheduledWorkingDay,
 CASE WHEN r.DailyRecordID IS NULL THEN 1 ELSE 0 END MissingDay,
 CASE WHEN r.DayStatus=N'Working Day' THEN 1 ELSE 0 END WorkedDay
 FROM Coverage c LEFT JOIN dbo.VehicleDailyRecords r ON r.VehicleID=c.VehicleID AND r.AgreementID=c.AgreementID AND r.RecordDate=c.RecordDate
);
GO
CREATE OR ALTER FUNCTION dbo.fn_WeeklyAttendanceKPIs(@From date,@Through date)
RETURNS TABLE
AS RETURN
(
 WITH W AS (
 SELECT DriverID,VehicleID,WeekStart,COUNT(*) CoveredDays,SUM(WorkedDay) WorkedDays,SUM(MissingDay) NotRecordedDays,
 SUM(CASE WHEN DayStatus=N'Absent' THEN 1 ELSE 0 END) AbsentDays,
 SUM(CASE WHEN DayStatus=N'Off Day' THEN 1 ELSE 0 END) OffDays,
 SUM(CASE WHEN DayStatus=N'Maintenance Day' THEN 1 ELSE 0 END) MaintenanceDays,
 SUM(COALESCE(ScheduledWorkingDay,0)) FixedTarget,
 SUM(CASE WHEN ScheduledWorkingDay IS NULL THEN 1 ELSE 0 END) FlexibleDays
 FROM dbo.fn_DriverAttendance(@From,@Through) GROUP BY DriverID,VehicleID,WeekStart
 ), T AS (
 SELECT *,FixedTarget+FlexibleDays-(FlexibleDays/7) ExpectedWorkingDays FROM W
 )
 SELECT *,CAST(100.0*WorkedDays/NULLIF(ExpectedWorkingDays,0) AS decimal(9,2)) TargetCompletionRate FROM T
);
GO
