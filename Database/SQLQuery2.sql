
USE CarrrDB;
GO

UPDATE RentalAgreements
SET StartDate = '2026-09-29'
WHERE AgreementID = 1;
GO

SELECT
    AgreementID,
    DailyRent,
    WeeklyOffDay,
    StartDate,
    EndDate
FROM RentalAgreements
WHERE AgreementID = 1;
GO
