-- Run after V1 setup in an isolated test database.
USE CarrrDB_Test;
GO
SET NOCOUNT ON;
IF OBJECT_ID(N'dbo.trg_DriverAssignments_NoOverlap',N'TR') IS NULL THROW 51200,'Missing assignment protection',1;
IF OBJECT_ID(N'dbo.trg_RentalAgreements_NoOverlap',N'TR') IS NULL THROW 51201,'Missing agreement protection',1;
IF DATABASE_PRINCIPAL_ID(N'CarrrAppRole') IS NULL THROW 51202,'Missing application role',1;
IF EXISTS (SELECT 1 FROM dbo.DriverAssignments a JOIN dbo.DriverAssignments b ON a.VehicleID=b.VehicleID AND a.AssignmentID<b.AssignmentID WHERE CONVERT(date,a.StartDateTime)<=COALESCE(CONVERT(date,b.EndDateTime),'99991231') AND CONVERT(date,b.StartDateTime)<=COALESCE(CONVERT(date,a.EndDateTime),'99991231')) THROW 51203,'Existing assignment overlap',1;
IF EXISTS (SELECT 1 FROM dbo.RentalAgreements a JOIN dbo.RentalAgreements b ON a.AssignmentID=b.AssignmentID AND a.AgreementID<b.AgreementID WHERE a.StartDate<=COALESCE(b.EndDate,'99991231') AND b.StartDate<=COALESCE(a.EndDate,'99991231')) THROW 51204,'Existing agreement overlap',1;
BEGIN TRAN;
BEGIN TRY
 CREATE USER CarrrReleaseTestUser WITHOUT LOGIN;
 ALTER ROLE CarrrAppRole ADD MEMBER CarrrReleaseTestUser;
 EXECUTE AS USER=N'CarrrReleaseTestUser';
 DECLARE @ok bit=CASE WHEN HAS_PERMS_BY_NAME(N'dbo.VehicleDailyRecords',N'OBJECT',N'UPDATE')=1 AND HAS_PERMS_BY_NAME(N'dbo.DriverManualTransactions',N'OBJECT',N'UPDATE')=0 AND HAS_PERMS_BY_NAME(N'dbo.DriverManualTransactions',N'OBJECT',N'DELETE')=0 AND HAS_PERMS_BY_NAME(N'dbo.vw_FleetDashboard',N'OBJECT',N'SELECT')=1 THEN 1 ELSE 0 END;
 REVERT;
 IF @ok=0 THROW 51205,'Application permissions mismatch',1;
 ROLLBACK;
END TRY
BEGIN CATCH
 IF USER_NAME()=N'CarrrReleaseTestUser' REVERT;
 IF @@TRANCOUNT>0 ROLLBACK;
 THROW;
END CATCH;
PRINT 'PASS: V1 integrity and permission smoke checks.';
GO
