
USE CarrrDB;
GO

SELECT
    D.FullName,
    V.Brand,
    V.Model,
    DA.StartDateTime AS ActualPickupDate,
    RA.StartDate AS AgreementStartDate,
    RA.DailyRent,
    RA.WeeklyOffDay
FROM DriverAssignments DA
JOIN Drivers D
    ON DA.DriverID = D.DriverID
JOIN Vehicles V
    ON DA.VehicleID = V.VehicleID
JOIN RentalAgreements RA
    ON DA.AssignmentID = RA.AssignmentID
WHERE V.ChassisNumber = '48289659';
GO

-- Show the complete allowed day statuses
SELECT
    name,
    definition
FROM sys.check_constraints
WHERE parent_object_id =
    OBJECT_ID('dbo.VehicleDailyRecords');
GO
