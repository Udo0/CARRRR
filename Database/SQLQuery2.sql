
USE CarrrDB;
GO

INSERT INTO Vehicles
(
    Brand,
    Model,
    VehicleYear,
    ChassisNumber,
    EngineNumber,
    LicensePlate,
    LicenseExpiryDate,
    OwnershipType,
    OwnerID
)
VALUES
(
    N'Renault',
    N'Logan',
    2013,
    '48289659',
    '27857',
    N'ا ط ن ٢٦٨٧',
    '2027-02-20',
    'Company-Owned',
    NULL
);
GO

SELECT *
FROM Vehicles;
GO
