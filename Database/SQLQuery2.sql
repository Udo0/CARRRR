
USE CarrrDB;
GO

-- Check existing daily records
SELECT
    COUNT(*) AS ExistingRecords,
    MIN(RecordDate) AS FirstRecord,
    MAX(RecordDate) AS LastRecord
FROM VehicleDailyRecords;
GO

-- Check allowed constraints on the table
SELECT
    name AS ConstraintName,
    definition AS ConstraintDefinition
FROM sys.check_constraints
WHERE parent_object_id =
    OBJECT_ID('dbo.VehicleDailyRecords');
GO

-- Check Tamer's agreement
SELECT
    RA.AgreementID,
    RA.DailyRent,
    RA.WeeklyOffDay,
    RA.StartDate,
    RA.EndDate
FROM RentalAgreements RA
JOIN DriverAssignments DA
    ON RA.AssignmentID = DA.AssignmentID
JOIN Drivers D
    ON DA.DriverID = D.DriverID
WHERE D.FullName = N'تامر';
GO
