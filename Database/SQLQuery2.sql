
SELECT
    D.FullName,
    V.Brand,
    V.Model,
    DA.StartDateTime,
    DA.EndDateTime
FROM DriverAssignments DA
JOIN Drivers D ON DA.DriverID = D.DriverID
JOIN Vehicles V ON DA.VehicleID = V.VehicleID
WHERE V.ChassisNumber = '48289659';
GO
