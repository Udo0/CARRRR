
USE CarrrDB;
GO

CREATE TABLE Drivers
(
    DriverID INT IDENTITY(1,1) PRIMARY KEY,
    FullName NVARCHAR(100) NOT NULL,
    MobileNumber VARCHAR(20) NOT NULL,
    NationalID VARCHAR(20) NULL,
    Address NVARCHAR(250) NULL,
    EmergencyContact VARCHAR(20) NULL,
    LicenseNumber VARCHAR(50) NOT NULL,
    LicenseExpiryDate DATE NOT NULL
);
GO
