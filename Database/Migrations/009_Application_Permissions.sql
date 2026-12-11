-- Migration 009: least-privilege application role; no login or credentials.
IF DATABASE_PRINCIPAL_ID(N'CarrrAppRole') IS NULL CREATE ROLE CarrrAppRole AUTHORIZATION dbo;
GO
GRANT SELECT ON dbo.Vehicles TO CarrrAppRole;
GRANT SELECT ON dbo.Drivers TO CarrrAppRole;
GRANT SELECT ON dbo.DriverAssignments TO CarrrAppRole;
GRANT SELECT ON dbo.RentalAgreements TO CarrrAppRole;
GRANT SELECT,INSERT,UPDATE ON dbo.VehicleDailyRecords TO CarrrAppRole;
GRANT SELECT,INSERT,UPDATE ON dbo.VehicleExpenses TO CarrrAppRole;
GRANT SELECT,INSERT,UPDATE ON dbo.VehicleExpensePayments TO CarrrAppRole;
GRANT SELECT,INSERT,UPDATE ON dbo.VehicleExpenseAllocations TO CarrrAppRole;
GRANT SELECT,INSERT ON dbo.DriverManualTransactions TO CarrrAppRole;
DENY UPDATE,DELETE ON dbo.DriverManualTransactions TO CarrrAppRole;
DENY DELETE ON dbo.VehicleDailyRecords TO CarrrAppRole;
GRANT SELECT ON dbo.vw_DriverManualBalances TO CarrrAppRole;
GRANT SELECT ON dbo.vw_DailyVehiclePerformance TO CarrrAppRole;
GRANT SELECT ON dbo.vw_WeeklyDriverKPIs TO CarrrAppRole;
GRANT SELECT ON dbo.vw_MonthlyDriverKPIs TO CarrrAppRole;
GRANT SELECT ON dbo.vw_VehicleMaintenanceHistory TO CarrrAppRole;
GRANT SELECT ON dbo.vw_MonthlyVehicleExpenses TO CarrrAppRole;
GRANT SELECT ON dbo.vw_MonthlyVehicleFinancials TO CarrrAppRole;
GRANT SELECT ON dbo.vw_FleetDashboard TO CarrrAppRole;
GRANT SELECT ON dbo.fn_DriverAttendance TO CarrrAppRole;
GRANT SELECT ON dbo.fn_WeeklyAttendanceKPIs TO CarrrAppRole;
GO
-- Provision a dedicated database user separately; never grant db_owner.
-- Master data writes remain administrator-only until API workflows are designed.
