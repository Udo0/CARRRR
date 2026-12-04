
USE CarrrDB;
GO

CREATE TABLE Owners
(
    OwnerID INT IDENTITY(1,1) PRIMARY KEY,
    FullName NVARCHAR(100) NOT NULL,
    MobileNumber VARCHAR(20) NOT NULL,
    NationalID VARCHAR(20) NULL,
    Address NVARCHAR(250) NULL
);
GO

CREATE TABLE Vehicles
(
    VehicleID INT IDENTITY(1,1) PRIMARY KEY,
    Brand NVARCHAR(50) NOT NULL,
    Model NVARCHAR(50) NOT NULL,
    VehicleYear INT NOT NULL,
    ChassisNumber VARCHAR(50) NOT NULL UNIQUE,
    EngineNumber VARCHAR(50) NOT NULL UNIQUE,
    LicensePlate NVARCHAR(30) NOT NULL UNIQUE,
    LicenseExpiryDate DATE NOT NULL,

    OwnershipType VARCHAR(20) NOT NULL,

    OwnerID INT NULL,

    CONSTRAINT FK_Vehicles_Owners
        FOREIGN KEY (OwnerID)
        REFERENCES Owners(OwnerID),

    CONSTRAINT CK_Vehicles_OwnershipType
        CHECK (OwnershipType IN ('Company-Owned', 'Managed')),

    CONSTRAINT CK_Vehicles_Owner
        CHECK (
            (OwnershipType = 'Managed' AND OwnerID IS NOT NULL)
            OR
            (OwnershipType = 'Company-Owned' AND OwnerID IS NULL)
        ),

    CONSTRAINT UQ_Vehicles_Owner
        UNIQUE (OwnerID)
);
GO
