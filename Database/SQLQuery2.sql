
-- Add Tamer with temporary information
IF NOT EXISTS
(
    SELECT 1
    FROM Drivers
    WHERE LicenseNumber = 'PENDING-TAMER-001'
)
BEGIN
    INSERT INTO Drivers
    (
        FullName,
        MobileNumber,
        NationalID,
        Address,
        EmergencyContact,
        LicenseNumber,
        LicenseExpiryDate
    )
    VALUES
    (
        N'تامر',
        'PENDING',
        NULL,
        NULL,
        NULL,
        'PENDING-TAMER-001',
        NULL
    );
END;
GO

-- Assign Tamer to the first vehicle
DECLARE @VehicleID INT;
DECLARE @DriverID INT;

SELECT @VehicleID = VehicleID
FROM Vehicles
WHERE ChassisNumber = '48289659';

SELECT @DriverID = DriverID
FROM Drivers
WHERE LicenseNumber = 'PENDING-TAMER-001';

IF @VehicleID IS NOT NULL
AND @DriverID IS NOT NULL
AND NOT EXISTS
(
    SELECT 1
    FROM DriverAssignments
    WHERE VehicleID = @VehicleID
    AND EndDateTime IS NULL
)
BEGIN
    INSERT INTO DriverAssignments
    (
        VehicleID,
        DriverID,
        StartDateTime,
        EndDateTime
    )
    VALUES
    (
        @VehicleID,
        @DriverID,
        SYSDATETIME(),
        NULL
    );
END;
GO
