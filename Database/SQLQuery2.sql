
USE CarrrDB;
GO

BEGIN TRANSACTION;

INSERT INTO RentalAgreements
(
    AssignmentID,
    DailyRent,
    WeeklyOffDay,
    StartDate,
    EndDate,
    Notes
)
SELECT
    A.AssignmentID,
    600.00,
    N'Friday',
    '2026-09-29',
    NULL,
    N'Initial rental agreement - Tamer'
FROM DriverAssignments A
INNER JOIN Drivers D
    ON A.DriverID = D.DriverID
INNER JOIN Vehicles V
    ON A.VehicleID = V.VehicleID
WHERE V.ChassisNumber = '48289659'
  AND D.LicenseNumber = 'PENDING-TAMER-001'
  AND A.StartDateTime >= '2026-09-29'
  AND A.StartDateTime < '2026-09-30'
  AND A.EndDateTime IS NULL
  AND NOT EXISTS
  (
      SELECT 1
      FROM RentalAgreements RA
      WHERE RA.AssignmentID = A.AssignmentID
  );

IF @@ROWCOUNT = 1
    COMMIT TRANSACTION;
ELSE
BEGIN
    ROLLBACK TRANSACTION;
    PRINT 'No agreement inserted. Check the assignment or existing agreement.';
END;
GO
