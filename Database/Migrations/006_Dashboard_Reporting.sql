-- Migration 006: dashboard reporting. Apply after 005.
CREATE OR ALTER VIEW dbo.vw_MonthlyVehicleFinancials AS
WITH Rent AS (
 SELECT VehicleID,MonthStart,SUM(RentDue) RentDue,SUM(AmountPaid) AmountPaid,
 SUM(DriverRentShortfall) DriverRentShortfall
 FROM dbo.vw_DailyVehiclePerformance GROUP BY VehicleID,MonthStart
), KeysByMonth AS (
 SELECT VehicleID,MonthStart FROM Rent
 UNION SELECT VehicleID,MonthStart FROM dbo.vw_MonthlyVehicleExpenses
)
SELECT k.VehicleID,k.MonthStart,COALESCE(r.RentDue,0) RentDue,
 COALESCE(r.AmountPaid,0) AmountPaid,COALESCE(r.DriverRentShortfall,0) DriverRentShortfall,
 COALESCE(e.TotalPaid,0) TotalExpensePaid,COALESCE(e.CompanyPaid,0) CompanyExpensePaid,
 COALESCE(e.MaintenancePaid,0) MaintenancePaid,COALESCE(e.CompanyMaintenancePaid,0) CompanyMaintenancePaid,
 COALESCE(r.AmountPaid,0)-COALESCE(e.CompanyPaid,0) NetRentAfterCompanyExpenses,
 CAST(100.0* r.AmountPaid/NULLIF(r.RentDue,0) AS decimal(9,2)) CollectionRate
FROM KeysByMonth k LEFT JOIN Rent r ON r.VehicleID=k.VehicleID AND r.MonthStart=k.MonthStart
LEFT JOIN dbo.vw_MonthlyVehicleExpenses e ON e.VehicleID=k.VehicleID AND e.MonthStart=k.MonthStart;
GO
CREATE OR ALTER VIEW dbo.vw_FleetDashboard AS
SELECT MonthStart,SUM(RentDue) RentDue,SUM(AmountPaid) AmountPaid,
 SUM(DriverRentShortfall) DriverRentShortfall,SUM(CompanyExpensePaid) CompanyExpensePaid,
 SUM(MaintenancePaid) MaintenancePaid,SUM(CompanyMaintenancePaid) CompanyMaintenancePaid,
 SUM(NetRentAfterCompanyExpenses) NetRentAfterCompanyExpenses,
 CAST(100.0*SUM(AmountPaid)/NULLIF(SUM(RentDue),0) AS decimal(9,2)) CollectionRate
FROM dbo.vw_MonthlyVehicleFinancials GROUP BY MonthStart;
GO
-- Recorded-day KPIs only; missing days and schedule targets require calendar coverage.
CREATE OR ALTER VIEW dbo.vw_WeeklyDriverKPIs AS
SELECT *,CAST(100.0*AmountPaid/NULLIF(RentDue,0) AS decimal(9,2)) CollectionRate,
 CAST(100.0*WorkedVehicleDays/NULLIF(WorkedVehicleDays+AbsentVehicleDays,0) AS decimal(9,2)) RecordedAttendanceRate
FROM dbo.vw_WeeklyDriverPerformance;
GO
CREATE OR ALTER VIEW dbo.vw_MonthlyDriverKPIs AS
SELECT *,CAST(100.0*AmountPaid/NULLIF(RentDue,0) AS decimal(9,2)) CollectionRate,
 CAST(100.0*WorkedVehicleDays/NULLIF(WorkedVehicleDays+AbsentVehicleDays,0) AS decimal(9,2)) RecordedAttendanceRate
FROM dbo.vw_MonthlyDriverPerformance;
GO
