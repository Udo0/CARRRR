-- Migration 008: V1 daily-granularity overlap protection.
-- Existing overlaps must be resolved before installation.
IF EXISTS (SELECT 1 FROM dbo.DriverAssignments a JOIN dbo.DriverAssignments b ON a.VehicleID=b.VehicleID AND a.AssignmentID<b.AssignmentID WHERE CONVERT(date,a.StartDateTime)<=COALESCE(CONVERT(date,b.EndDateTime),'99991231') AND CONVERT(date,b.StartDateTime)<=COALESCE(CONVERT(date,a.EndDateTime),'99991231'))
 THROW 51040,'Existing vehicle assignment overlap.',1;
IF EXISTS (SELECT 1 FROM dbo.RentalAgreements a JOIN dbo.RentalAgreements b ON a.AssignmentID=b.AssignmentID AND a.AgreementID<b.AgreementID WHERE a.StartDate<=COALESCE(b.EndDate,'99991231') AND b.StartDate<=COALESCE(a.EndDate,'99991231'))
 THROW 51041,'Existing agreement overlap.',1;
GO
CREATE OR ALTER TRIGGER dbo.trg_DriverAssignments_NoOverlap ON dbo.DriverAssignments AFTER INSERT,UPDATE AS
BEGIN
 SET NOCOUNT ON;
 DECLARE @Lock int;
 SELECT @Lock=v.VehicleID FROM dbo.Vehicles v WITH(UPDLOCK,HOLDLOCK) JOIN (SELECT VehicleID FROM inserted UNION SELECT VehicleID FROM deleted) i ON i.VehicleID=v.VehicleID;
 IF EXISTS (SELECT 1 FROM inserted a JOIN dbo.DriverAssignments b WITH(UPDLOCK,HOLDLOCK) ON a.VehicleID=b.VehicleID AND a.AssignmentID<>b.AssignmentID WHERE CONVERT(date,a.StartDateTime)<=COALESCE(CONVERT(date,b.EndDateTime),'99991231') AND CONVERT(date,b.StartDateTime)<=COALESCE(CONVERT(date,a.EndDateTime),'99991231'))
 THROW 51040,'Vehicle assignment dates overlap.',1;
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_RentalAgreements_NoOverlap ON dbo.RentalAgreements AFTER INSERT,UPDATE AS
BEGIN
 SET NOCOUNT ON;
 DECLARE @Lock int;
 SELECT @Lock=a.AssignmentID FROM dbo.DriverAssignments a WITH(UPDLOCK,HOLDLOCK) JOIN (SELECT AssignmentID FROM inserted UNION SELECT AssignmentID FROM deleted) i ON i.AssignmentID=a.AssignmentID;
 IF EXISTS (SELECT 1 FROM inserted a JOIN dbo.RentalAgreements b WITH(UPDLOCK,HOLDLOCK) ON a.AssignmentID=b.AssignmentID AND a.AgreementID<>b.AgreementID WHERE a.StartDate<=COALESCE(b.EndDate,'99991231') AND b.StartDate<=COALESCE(a.EndDate,'99991231'))
 THROW 51041,'Rental agreement dates overlap.',1;
END;
GO
