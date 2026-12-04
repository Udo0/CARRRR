
USE CarrrDB;
GO

UPDATE DA
SET StartDateTime = '2026-09-29T00:00:00'
FROM DriverAssignments DA
INNER JOIN Drivers D
    ON DA.DriverID = D.DriverID
INNER JOIN Vehicles V
    ON DA.VehicleID = V.VehicleID
WHERE D.LicenseNumber = 'PENDING-TAMER-001'
  AND V.ChassisNumber = '48289659'
  AND DA.EndDateTime IS NULL;
GO
