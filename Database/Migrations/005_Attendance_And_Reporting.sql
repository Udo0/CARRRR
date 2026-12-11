-- Migration 005: attendance and cash-basis reporting foundation.
IF DB_NAME() NOT IN (N'CarrrDB',N'CarrrDB_Test')
    THROW 51030, 'Unexpected database.', 1;
GO
SET XACT_ABORT ON;
BEGIN TRANSACTION;
ALTER TABLE dbo.VehicleDailyRecords DROP CONSTRAINT CK_VehicleDailyRecords_Status;
ALTER TABLE dbo.VehicleDailyRecords WITH CHECK ADD CONSTRAINT CK_VehicleDailyRecords_Status
CHECK (DayStatus IN (N'Working Day',N'Maintenance Day',N'Off Day',N'Absent'));
COMMIT;
GO
CREATE OR ALTER VIEW dbo.vw_DailyVehiclePerformance AS
SELECT r.DailyRecordID,r.VehicleID,a.DriverID,r.AgreementID,r.RecordDate,r.DayStatus,
r.RentResponsibility,r.RentDue,r.AmountPaid,
CASE WHEN r.RentResponsibility=N'Driver' THEN r.RentDue-r.AmountPaid ELSE 0 END AS DriverRentShortfall,
CASE WHEN r.DayStatus=N'Working Day' THEN 1 ELSE 0 END AS WorkedDay,
CASE WHEN r.DayStatus=N'Absent' THEN 1 ELSE 0 END AS AbsentDay,
CASE WHEN r.DayStatus=N'Off Day' THEN 1 ELSE 0 END AS OffDay,
CASE WHEN r.DayStatus=N'Maintenance Day' THEN 1 ELSE 0 END AS MaintenanceDay,
DATEADD(day,-((DATEDIFF(day,CONVERT(date,'19000106'),r.RecordDate)%7+7)%7),r.RecordDate) AS WeekStart,
DATEFROMPARTS(YEAR(r.RecordDate),MONTH(r.RecordDate),1) AS MonthStart
FROM dbo.VehicleDailyRecords r
LEFT JOIN dbo.RentalAgreements g ON g.AgreementID=r.AgreementID
LEFT JOIN dbo.DriverAssignments a ON a.AssignmentID=g.AssignmentID;
GO
CREATE OR ALTER VIEW dbo.vw_WeeklyDriverPerformance AS
SELECT DriverID,WeekStart,COUNT(*) AS RecordedVehicleDays,SUM(WorkedDay) AS WorkedVehicleDays,
SUM(AbsentDay) AS AbsentVehicleDays,SUM(OffDay) AS OffVehicleDays,SUM(MaintenanceDay) AS MaintenanceVehicleDays,
SUM(RentDue) AS RentDue,SUM(AmountPaid) AS AmountPaid,SUM(DriverRentShortfall) AS DriverRentShortfall
FROM dbo.vw_DailyVehiclePerformance WHERE DriverID IS NOT NULL GROUP BY DriverID,WeekStart;
GO
CREATE OR ALTER VIEW dbo.vw_MonthlyDriverPerformance AS
SELECT DriverID,MonthStart,COUNT(*) AS RecordedVehicleDays,SUM(WorkedDay) AS WorkedVehicleDays,
SUM(AbsentDay) AS AbsentVehicleDays,SUM(OffDay) AS OffVehicleDays,SUM(MaintenanceDay) AS MaintenanceVehicleDays,
SUM(RentDue) AS RentDue,SUM(AmountPaid) AS AmountPaid,SUM(DriverRentShortfall) AS DriverRentShortfall
FROM dbo.vw_DailyVehiclePerformance WHERE DriverID IS NOT NULL GROUP BY DriverID,MonthStart;
GO
CREATE OR ALTER VIEW dbo.vw_VehicleMaintenanceHistory AS
SELECT e.ExpenseID,e.VehicleID,e.ExpenseDate,e.Description,e.TotalAmount,
COALESCE(p.TotalPaid,0) AS TotalPaid,COALESCE(p.CompanyPaid,0) AS CompanyPaid,
e.TotalAmount-COALESCE(p.TotalPaid,0) AS UnpaidAmount
FROM dbo.VehicleExpenses e
OUTER APPLY (SELECT SUM(Amount) AS TotalPaid,SUM(CASE WHEN PaidByParty=N'Company' THEN Amount ELSE 0 END) AS CompanyPaid FROM dbo.VehicleExpensePayments WHERE ExpenseID=e.ExpenseID) p
WHERE e.ExpenseCategory=N'Maintenance';
GO
CREATE OR ALTER VIEW dbo.vw_MonthlyVehicleExpenses AS
SELECT e.VehicleID,DATEFROMPARTS(YEAR(p.PaymentDateTime),MONTH(p.PaymentDateTime),1) AS MonthStart,
SUM(p.Amount) AS TotalPaid,
SUM(CASE WHEN p.PaidByParty=N'Company' THEN p.Amount ELSE 0 END) AS CompanyPaid,
SUM(CASE WHEN e.ExpenseCategory=N'Maintenance' THEN p.Amount ELSE 0 END) AS MaintenancePaid,
SUM(CASE WHEN e.ExpenseCategory=N'Maintenance' AND p.PaidByParty=N'Company' THEN p.Amount ELSE 0 END) AS CompanyMaintenancePaid
FROM dbo.VehicleExpenses e JOIN dbo.VehicleExpensePayments p ON p.ExpenseID=e.ExpenseID
GROUP BY e.VehicleID,DATEFROMPARTS(YEAR(p.PaymentDateTime),MONTH(p.PaymentDateTime),1);
GO
