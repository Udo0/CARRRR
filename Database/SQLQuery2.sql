
SELECT
    RA.AgreementID,
    V.Brand,
    V.Model,
    V.VehicleYear,
    D.FullName AS DriverName,
    RA.DailyRent,
    RA.WeeklyOffDay,
    RA.StartDate,
    RA.EndDate
FROM RentalAgreements RA
JOIN DriverAssignments DA
    ON RA.AssignmentID = DA.AssignmentID
JOIN Vehicles V
    ON DA.VehicleID = V.VehicleID
JOIN Drivers D
    ON DA.DriverID = D.DriverID;
GO
