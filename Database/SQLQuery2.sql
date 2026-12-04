
DECLARE @AssignmentID INT;
DECLARE @StartDate DATE;

SELECT TOP 1
    @AssignmentID = AssignmentID,
    @StartDate = CAST(StartDateTime AS DATE)
FROM DriverAssignments
WHERE VehicleID = (
    SELECT VehicleID
    FROM Vehicles
    WHERE ChassisNumber = '48289659'
)
AND EndDateTime IS NULL;

IF @AssignmentID IS NULL
BEGIN
    THROW 50001, 'No active driver assignment found.', 1;
END;

IF NOT EXISTS
(
    SELECT 1
    FROM RentalAgreements
    WHERE AssignmentID = @AssignmentID
      AND EndDate IS NULL
)
BEGIN
    INSERT INTO RentalAgreements
    (
        AssignmentID,
        DailyRent,
        WeeklyOffDay,
        StartDate,
        EndDate,
        Notes
    )
    VALUES
    (
        @AssignmentID,
        600,
        N'Friday',
        @StartDate,
        NULL,
        N'Tamer - Renault Logan 2013'
    );
END;
GO
