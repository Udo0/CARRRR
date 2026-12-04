
SELECT
    V.VehicleID,
    V.Brand,
    V.Model,
    V.VehicleYear,
    D.DriverID,
    D.FullName,
    D.MobileNumber,
    A.StartDateTime
FROM Vehicles V
JOIN DriverAssignments A
    ON V.VehicleID = A.VehicleID
JOIN Drivers D
    ON A.DriverID = D.DriverID
WHERE A.EndDateTime IS NULL;
GO
