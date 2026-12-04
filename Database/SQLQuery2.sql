
USE CarrrDB;
GO

SELECT
    A.AssignmentID,
    D.FullName,
    V.Brand,
    V.Model,
    A.StartDateTime,
    A.EndDateTime,
    RA.AgreementID,
    RA.DailyRent,
    RA.WeeklyOffDay
FROM DriverAssignments A
JOIN Drivers D
    ON A.DriverID = D.DriverID
JOIN Vehicles V
    ON A.VehicleID = V.VehicleID
LEFT JOIN RentalAgreements RA
    ON A.AssignmentID = RA.AssignmentID
WHERE V.ChassisNumber = '48289659'
ORDER BY A.StartDateTime DESC;
GO
