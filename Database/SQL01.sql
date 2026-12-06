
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



USE CarrrDB;
GO
SELECT * FROM Owners;
SELECT * FROM Vehicles;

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

SELECT * FROM Owners;
SELECT * FROM Vehicles;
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


USE CarrrDB;
GO

CREATE TABLE Drivers
CREATE TABLE DriverAssignments
(
    DriverID INT IDENTITY(1,1) PRIMARY KEY,
    FullName NVARCHAR(100) NOT NULL,
    MobileNumber VARCHAR(20) NOT NULL,
    NationalID VARCHAR(20) NULL,
    Address NVARCHAR(250) NULL,
    EmergencyContact VARCHAR(20) NULL,
    LicenseNumber VARCHAR(50) NOT NULL,
    LicenseExpiryDate DATE NOT NULL
    AssignmentID INT IDENTITY(1,1) PRIMARY KEY,

    VehicleID INT NOT NULL,
    DriverID INT NOT NULL,

    StartDateTime DATETIME2 NOT NULL,
    EndDateTime DATETIME2 NULL,

    CONSTRAINT FK_Assignments_Vehicles
        FOREIGN KEY (VehicleID)
        REFERENCES Vehicles(VehicleID),

    CONSTRAINT FK_Assignments_Drivers
        FOREIGN KEY (DriverID)
        REFERENCES Drivers(DriverID),

    CONSTRAINT CK_Assignment_Dates
        CHECK (
            EndDateTime IS NULL
            OR EndDateTime >= StartDateTime
        )
);
GO 

SELECT TABLE_NAME
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_TYPE = 'BASE TABLE'
ORDER BY TABLE_NAME; 

SELECT TABLE_NAME
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_TYPE = 'BASE TABLE'
ORDER BY TABLE_NAME;
USE CarrrDB;
GO

ALTER TABLE Vehicles
DROP CONSTRAINT UQ_Vehicles_Owner;
GO

CREATE UNIQUE INDEX UX_Vehicles_OwnerID
ON Vehicles(OwnerID)
WHERE OwnerID IS NOT NULL;
GO 


USE CarrrDB;
GO

ALTER TABLE Vehicles
DROP CONSTRAINT UQ_Vehicles_Owner;
GO

CREATE UNIQUE INDEX UX_Vehicles_OwnerID
ON Vehicles(OwnerID)
WHERE OwnerID IS NOT NULL;
CREATE UNIQUE INDEX UX_One_Active_Driver_Per_Vehicle
ON DriverAssignments(VehicleID)
WHERE EndDateTime IS NULL;
GO


CREATE UNIQUE INDEX UX_One_Active_Driver_Per_Vehicle
ON DriverAssignments(VehicleID)
WHERE EndDateTime IS NULL;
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
ALTER TABLE Drivers
ALTER COLUMN LicenseExpiryDate DATE NULL;
GO 


USE CarrrDB;
-- Add Tamer with temporary information
IF NOT EXISTS
(
    SELECT 1
    FROM Drivers
    WHERE LicenseNumber = 'PENDING-TAMER-001'
)
BEGIN
    INSERT INTO Drivers
    (
        FullName,
        MobileNumber,
        NationalID,
        Address,
        EmergencyContact,
        LicenseNumber,
        LicenseExpiryDate
    )
    VALUES
    (
        N'تامر',
        'PENDING',
        NULL,
        NULL,
        NULL,
        'PENDING-TAMER-001',
        NULL
    );
END;
GO

ALTER TABLE Drivers
ALTER COLUMN LicenseExpiryDate DATE NULL;
-- Assign Tamer to the first vehicle
DECLARE @VehicleID INT;
DECLARE @DriverID INT;

SELECT @VehicleID = VehicleID
FROM Vehicles
WHERE ChassisNumber = '48289659';

SELECT @DriverID = DriverID
FROM Drivers
WHERE LicenseNumber = 'PENDING-TAMER-001';

IF @VehicleID IS NOT NULL
AND @DriverID IS NOT NULL
AND NOT EXISTS
(
    SELECT 1
    FROM DriverAssignments
    WHERE VehicleID = @VehicleID
    AND EndDateTime IS NULL
)
BEGIN
    INSERT INTO DriverAssignments
    (
        VehicleID,
        DriverID,
        StartDateTime,
        EndDateTime
    )
    VALUES
    (
        @VehicleID,
        @DriverID,
        SYSDATETIME(),
        NULL
    );
END;
GO

-- Add Tamer with temporary information
IF NOT EXISTS
(
    SELECT 1
    FROM Drivers
    WHERE LicenseNumber = 'PENDING-TAMER-001'
)
BEGIN
    INSERT INTO Drivers
    (
        FullName,
        MobileNumber,
        NationalID,
        Address,
        EmergencyContact,
        LicenseNumber,
        LicenseExpiryDate
    )
    VALUES
    (
        N'تامر',
        'PENDING',
        NULL,
        NULL,
        NULL,
        'PENDING-TAMER-001',
        NULL
    );
END;
GO

-- Assign Tamer to the first vehicle
DECLARE @VehicleID INT;
DECLARE @DriverID INT;

SELECT @VehicleID = VehicleID
FROM Vehicles
WHERE ChassisNumber = '48289659';

SELECT @DriverID = DriverID
FROM Drivers
WHERE LicenseNumber = 'PENDING-TAMER-001';

IF @VehicleID IS NOT NULL
AND @DriverID IS NOT NULL
AND NOT EXISTS
(
    SELECT 1
    FROM DriverAssignments
    WHERE VehicleID = @VehicleID
    AND EndDateTime IS NULL
)
BEGIN
    INSERT INTO DriverAssignments
    (
        VehicleID,
        DriverID,
        StartDateTime,
        EndDateTime
    )
    VALUES
    (
        @VehicleID,
        @DriverID,
        SYSDATETIME(),
        NULL
    );
END;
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
USE CarrrDB;
GO

CREATE TABLE RentalAgreements
(
    AgreementID INT IDENTITY(1,1) PRIMARY KEY,

    AssignmentID INT NOT NULL,

    DailyRent DECIMAL(10,2) NOT NULL,

    WeeklyOffDay NVARCHAR(10) NOT NULL,

    StartDate DATE NOT NULL,
    EndDate DATE NULL,

    Notes NVARCHAR(250) NULL,

    CONSTRAINT FK_RentalAgreements_Assignments
        FOREIGN KEY (AssignmentID)
        REFERENCES DriverAssignments(AssignmentID),

    CONSTRAINT CK_RentalAgreements_DailyRent
        CHECK (DailyRent > 0),

    CONSTRAINT CK_RentalAgreements_Dates
        CHECK (EndDate IS NULL OR EndDate >= StartDate),

    CONSTRAINT CK_RentalAgreements_OffDay
        CHECK (WeeklyOffDay IN
        (
            N'Saturday', N'Sunday', N'Monday',
            N'Tuesday', N'Wednesday', N'Thursday',
            N'Friday'
        ))
);
GO

CREATE UNIQUE INDEX UX_One_Active_RentalAgreement
ON RentalAgreements(AssignmentID)
WHERE EndDate IS NULL;
GO

USE CarrrDB;
GO

CREATE TABLE RentalAgreements
DECLARE @AssignmentID INT;
DECLARE @StartDate DATE;

SELECT TOP 1
    @AssignmentID = AssignmentID,
    @StartDate = CAST(StartDateTime AS DATE)
FROM DriverAssignments
WHERE VehicleID = (
    SELECT VehicleID
    FROM Vehicles
    WHERE ChassisNumber = '48289659'
)
AND EndDateTime IS NULL;

IF @AssignmentID IS NULL
BEGIN
    THROW 50001, 'No active driver assignment found.', 1;
END;

IF NOT EXISTS
(
    AgreementID INT IDENTITY(1,1) PRIMARY KEY,

    AssignmentID INT NOT NULL,

    DailyRent DECIMAL(10,2) NOT NULL,

    WeeklyOffDay NVARCHAR(10) NOT NULL,

    StartDate DATE NOT NULL,
    EndDate DATE NULL,

    Notes NVARCHAR(250) NULL,

    CONSTRAINT FK_RentalAgreements_Assignments
        FOREIGN KEY (AssignmentID)
        REFERENCES DriverAssignments(AssignmentID),

    CONSTRAINT CK_RentalAgreements_DailyRent
        CHECK (DailyRent > 0),

    CONSTRAINT CK_RentalAgreements_Dates
        CHECK (EndDate IS NULL OR EndDate >= StartDate),

    CONSTRAINT CK_RentalAgreements_OffDay
        CHECK (WeeklyOffDay IN
        (
            N'Saturday', N'Sunday', N'Monday',
            N'Tuesday', N'Wednesday', N'Thursday',
            N'Friday'
        ))
);
GO

CREATE UNIQUE INDEX UX_One_Active_RentalAgreement
ON RentalAgreements(AssignmentID)
WHERE EndDate IS NULL;
    SELECT 1
    FROM RentalAgreements
    WHERE AssignmentID = @AssignmentID
      AND EndDate IS NULL
)
BEGIN
    INSERT INTO RentalAgreements
    (
        AssignmentID,
        DailyRent,
        WeeklyOffDay,
        StartDate,
        EndDate,
        Notes
    )
    VALUES
    (
        @AssignmentID,
        600,
        N'Friday',
        @StartDate,
        NULL,
        N'Tamer - Renault Logan 2013'
    );
END;
GO 

DECLARE @AssignmentID INT;
DECLARE @StartDate DATE;

SELECT TOP 1
    @AssignmentID = AssignmentID,
    @StartDate = CAST(StartDateTime AS DATE)
FROM DriverAssignments
WHERE VehicleID = (
    SELECT VehicleID
    FROM Vehicles
    WHERE ChassisNumber = '48289659'
)
AND EndDateTime IS NULL;

IF @AssignmentID IS NULL
BEGIN
    THROW 50001, 'No active driver assignment found.', 1;
END;

IF NOT EXISTS
(
    SELECT 1
    FROM RentalAgreements
    WHERE AssignmentID = @AssignmentID
      AND EndDate IS NULL
)
BEGIN
    INSERT INTO RentalAgreements
    (
        AssignmentID,
        DailyRent,
        WeeklyOffDay,
        StartDate,
        EndDate,
        Notes
    )
    VALUES
    (
        @AssignmentID,
        600,
        N'Friday',
        @StartDate,
        NULL,
        N'Tamer - Renault Logan 2013'
    );
END;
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
USE CarrrDB;
GO

CREATE TABLE VehicleDailyRecords
(
    DailyRecordID INT IDENTITY(1,1) PRIMARY KEY,

    VehicleID INT NOT NULL,

    AgreementID INT NULL,

    RecordDate DATE NOT NULL,

    DayStatus NVARCHAR(20) NOT NULL,

    EarnedRent DECIMAL(10,2) NOT NULL DEFAULT 0,

    Notes NVARCHAR(250) NULL,

    CreatedAt DATETIME2 NOT NULL DEFAULT SYSDATETIME(),

    CONSTRAINT FK_DailyRecords_Vehicles
        FOREIGN KEY (VehicleID)
        REFERENCES Vehicles(VehicleID),

    CONSTRAINT FK_DailyRecords_Agreements
        FOREIGN KEY (AgreementID)
        REFERENCES RentalAgreements(AgreementID),

    CONSTRAINT UQ_VehicleDailyRecords_Date
        UNIQUE (VehicleID, RecordDate),

    CONSTRAINT CK_VehicleDailyRecords_Status
        CHECK (DayStatus IN
        (
            N'Working Day',
            N'Maintenance Day',
            N'Off Day'
        )),

    CONSTRAINT CK_VehicleDailyRecords_Rent
        CHECK (EarnedRent >= 0)
);
GO 

SELECT
    TABLE_NAME
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_NAME = 'VehicleDailyRecords';
USE CarrrDB;
GO

CREATE TABLE DriverPayments
(
    PaymentID INT IDENTITY(1,1) PRIMARY KEY,

    DriverID INT NOT NULL,

    Amount DECIMAL(10,2) NOT NULL,

    PaymentMethod NVARCHAR(20) NOT NULL,

    PaymentDateTime DATETIME2 NOT NULL
        DEFAULT SYSDATETIME(),

    Notes NVARCHAR(250) NULL,

    CreatedAt DATETIME2 NOT NULL
        DEFAULT SYSDATETIME(),

    CONSTRAINT FK_DriverPayments_Drivers
        FOREIGN KEY (DriverID)
        REFERENCES Drivers(DriverID),

    CONSTRAINT CK_DriverPayments_Amount
        CHECK (Amount > 0),

    CONSTRAINT CK_DriverPayments_Method
        CHECK (PaymentMethod IN
        (
            N'Cash',
            N'InstaPay',
            N'Mobile Wallet'
        ))
);
GO

USE CarrrDB;
GO

CREATE TABLE DriverPayments
(
    PaymentID INT IDENTITY(1,1) PRIMARY KEY,

    DriverID INT NOT NULL,

    Amount DECIMAL(10,2) NOT NULL,

    PaymentMethod NVARCHAR(20) NOT NULL,

    PaymentDateTime DATETIME2 NOT NULL
        DEFAULT SYSDATETIME(),

    Notes NVARCHAR(250) NULL,

    CreatedAt DATETIME2 NOT NULL
        DEFAULT SYSDATETIME(),

    CONSTRAINT FK_DriverPayments_Drivers
        FOREIGN KEY (DriverID)
        REFERENCES Drivers(DriverID),

    CONSTRAINT CK_DriverPayments_Amount
        CHECK (Amount > 0),

    CONSTRAINT CK_DriverPayments_Method
        CHECK (PaymentMethod IN
        (
            N'Cash',
            N'InstaPay',
            N'Mobile Wallet'
        ))
);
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

USE CarrrDB;
GO

SELECT
    A.AssignmentID,
    D.FullName,
    V.Brand,
    V.Model,
    DA.StartDateTime,
    DA.EndDateTime
FROM DriverAssignments DA
JOIN Drivers D ON DA.DriverID = D.DriverID
JOIN Vehicles V ON DA.VehicleID = V.VehicleID
WHERE V.ChassisNumber = '48289659';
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
    D.FullName,
    V.Brand,
    V.Model,
    A.StartDateTime,
    A.EndDateTime,
    RA.AgreementID,
    RA.DailyRent,
    RA.WeeklyOffDay
    600.00,
    N'Friday',
    '2026-09-29',
    NULL,
    N'Initial rental agreement - Tamer'
FROM DriverAssignments A
JOIN Drivers D
INNER JOIN Drivers D
    ON A.DriverID = D.DriverID
JOIN Vehicles V
INNER JOIN Vehicles V
    ON A.VehicleID = V.VehicleID
LEFT JOIN RentalAgreements RA
    ON A.AssignmentID = RA.AssignmentID
WHERE V.ChassisNumber = '48289659'
ORDER BY A.StartDateTime DESC;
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

USE CarrrDB;
GO

BEGIN TRANSACTION;
-- Check existing daily records
SELECT
    COUNT(*) AS ExistingRecords,
    MIN(RecordDate) AS FirstRecord,
    MAX(RecordDate) AS LastRecord
FROM VehicleDailyRecords;
GO

INSERT INTO RentalAgreements
(
    AssignmentID,
    DailyRent,
    WeeklyOffDay,
    StartDate,
    EndDate,
    Notes
)
-- Check allowed constraints on the table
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
    name AS ConstraintName,
    definition AS ConstraintDefinition
FROM sys.check_constraints
WHERE parent_object_id =
    OBJECT_ID('dbo.VehicleDailyRecords');
GO

IF @@ROWCOUNT = 1
    COMMIT TRANSACTION;
ELSE
BEGIN
    ROLLBACK TRANSACTION;
    PRINT 'No agreement inserted. Check the assignment or existing agreement.';
END;
-- Check Tamer's agreement
SELECT
    RA.AgreementID,
    RA.DailyRent,
    RA.WeeklyOffDay,
    RA.StartDate,
    RA.EndDate
FROM RentalAgreements RA
JOIN DriverAssignments DA
    ON RA.AssignmentID = DA.AssignmentID
JOIN Drivers D
    ON DA.DriverID = D.DriverID
WHERE D.FullName = N'تامر';
GO

USE CarrrDB;
GO

-- Check existing daily records
SELECT
    COUNT(*) AS ExistingRecords,
    MIN(RecordDate) AS FirstRecord,
    MAX(RecordDate) AS LastRecord
FROM VehicleDailyRecords;
    D.FullName,
    V.Brand,
    V.Model,
    DA.StartDateTime AS ActualPickupDate,
    RA.StartDate AS AgreementStartDate,
    RA.DailyRent,
    RA.WeeklyOffDay
FROM DriverAssignments DA
JOIN Drivers D
    ON DA.DriverID = D.DriverID
JOIN Vehicles V
    ON DA.VehicleID = V.VehicleID
JOIN RentalAgreements RA
    ON DA.AssignmentID = RA.AssignmentID
WHERE V.ChassisNumber = '48289659';
GO

-- Check allowed constraints on the table
-- Show the complete allowed day statuses
SELECT
    name AS ConstraintName,
    definition AS ConstraintDefinition
    name,
    definition
FROM sys.check_constraints
WHERE parent_object_id =
    OBJECT_ID('dbo.VehicleDailyRecords');
GO

-- Check Tamer's agreement
SELECT
    RA.AgreementID,
    RA.DailyRent,
    RA.WeeklyOffDay,
    RA.StartDate,
    RA.EndDate
FROM RentalAgreements RA
JOIN DriverAssignments DA
    ON RA.AssignmentID = DA.AssignmentID
JOIN Drivers D
    ON DA.DriverID = D.DriverID
WHERE D.FullName = N'تامر';
GO

USE CarrrDB;
GO

SELECT
    D.FullName,
    V.Brand,
    V.Model,
    DA.StartDateTime AS ActualPickupDate,
    RA.StartDate AS AgreementStartDate,
    RA.DailyRent,
    RA.WeeklyOffDay
FROM DriverAssignments DA
JOIN Drivers D
    ON DA.DriverID = D.DriverID
JOIN Vehicles V
    ON DA.VehicleID = V.VehicleID
JOIN RentalAgreements RA
    ON DA.AssignmentID = RA.AssignmentID
WHERE V.ChassisNumber = '48289659';
UPDATE RentalAgreements
SET StartDate = '2026-09-29'
WHERE AgreementID = 1;
GO

-- Show the complete allowed day statuses
SELECT
    name,
    definition
FROM sys.check_constraints
WHERE parent_object_id =
    OBJECT_ID('dbo.VehicleDailyRecords');
    AgreementID,
    DailyRent,
    WeeklyOffDay,
    StartDate,
    EndDate
FROM RentalAgreements
WHERE AgreementID = 1;
GO

USE CarrrDB;
GO

-- تفاصيل الحقول وأنواعها
-- هل الحقول تقبل NULL؟
SELECT
    t.name AS TableName,
    c.column_id,
    c.name AS ColumnName,
    TYPE_NAME(c.user_type_id) AS DataType,
    c.max_length,
    c.precision,
    c.scale,
    c.is_nullable,
    c.is_identity
    c.is_nullable AS IsNullable
FROM sys.tables t
JOIN sys.columns c
    ON c.object_id = t.object_id
WHERE t.name IN (
    'RentalAgreements',
    'VehicleDailyRecords',
    'DriverPayments'
)
ORDER BY t.name, c.column_id;
JOIN sys.columns c ON c.object_id = t.object_id
WHERE
    (t.name = 'RentalAgreements'
     AND c.name IN ('DailyRent', 'WeeklyOffDay', 'StartDate', 'EndDate'))
    OR
    (t.name = 'DriverPayments'
     AND c.name IN ('Amount', 'PaymentMethod', 'PaymentDateTime'));

-- نص شروط الجداول بالكامل
-- عرض شروط الدفع وأيام الإجازة كاملة
SELECT
    OBJECT_NAME(parent_object_id) AS TableName,
    name AS ConstraintName,
    CAST(definition AS NVARCHAR(MAX)) AS FullRule
    definition AS FullDefinition
FROM sys.check_constraints
WHERE parent_object_id IN (
    OBJECT_ID('dbo.RentalAgreements'),
    OBJECT_ID('dbo.VehicleDailyRecords'),
    OBJECT_ID('dbo.DriverPayments')
);

-- الاتفاق الحالي
SELECT * FROM dbo.RentalAgreements;

-- طرق الدفع المسموح بها حاليًا ستظهر في شروط الجدول أعلاه
);

USE CarrrDB;
GO

-- هل الحقول تقبل NULL؟
SELECT
    t.name AS TableName,
    c.name AS ColumnName,
    TYPE_NAME(c.user_type_id) AS DataType,
    c.is_nullable AS IsNullable
FROM sys.tables t
JOIN sys.columns c ON c.object_id = t.object_id
WHERE
    (t.name = 'RentalAgreements'
     AND c.name IN ('DailyRent', 'WeeklyOffDay', 'StartDate', 'EndDate'))
    OR
    (t.name = 'DriverPayments'
     AND c.name IN ('Amount', 'PaymentMethod', 'PaymentDateTime'));

-- عرض شروط الدفع وأيام الإجازة كاملة
SELECT
    OBJECT_NAME(parent_object_id) AS TableName,
    name AS ConstraintName,
    definition AS FullDefinition
FROM sys.check_constraints
WHERE parent_object_id IN (
    OBJECT_ID('dbo.RentalAgreements'),
    OBJECT_ID('dbo.DriverPayments')
);
SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;

    -- التأكد من وجود الاتفاق الأول بالشكل المتوقع
    IF NOT EXISTS (
        SELECT 1
        FROM dbo.RentalAgreements
        WHERE AgreementID = 1
          AND AssignmentID = 1
          AND StartDate = '2026-09-29'
    )
    BEGIN
        THROW 50001, 'Agreement 1 does not match the expected data. No changes made.', 1;
    END;

    -- منع وجود أكثر من اتفاق بنفس تاريخ البداية
    IF (
        SELECT COUNT(*)
        FROM dbo.RentalAgreements
        WHERE AssignmentID = 1
          AND StartDate = '2026-10-07'
    ) > 1
    BEGIN
        THROW 50002, 'Duplicate agreements found for 2026-10-07.', 1;
    END;

    -- تحديث شرط يوم الإجازة للسماح بـ Not Fixed
    ALTER TABLE dbo.RentalAgreements
    DROP CONSTRAINT CK_RentalAgreements_OffDay;

    ALTER TABLE dbo.RentalAgreements
    ADD CONSTRAINT CK_RentalAgreements_OffDay
    CHECK (
        WeeklyOffDay IN (
            N'Monday',
            N'Tuesday',
            N'Wednesday',
            N'Thursday',
            N'Friday',
            N'Saturday',
            N'Sunday',
            N'Not Fixed'
        )
    );

    -- تصحيح الاتفاق الأول
    UPDATE dbo.RentalAgreements
    SET
        DailyRent = 700.00,
        EndDate = '2026-10-06',
        WeeklyOffDay = N'Not Fixed'
    WHERE AgreementID = 1;

    -- التأكد من عدم وجود اتفاق ثانٍ بقيم مختلفة
    IF EXISTS (
        SELECT 1
        FROM dbo.RentalAgreements
        WHERE AssignmentID = 1
          AND StartDate = '2026-10-07'
          AND (
              DailyRent <> 600.00
              OR EndDate IS NOT NULL
          )
    )
    BEGIN
        THROW 50003, 'An agreement exists on 2026-10-07 but its data is different.', 1;
    END;

    -- إضافة الاتفاق الثاني إذا لم يكن موجوداً
    IF NOT EXISTS (
        SELECT 1
        FROM dbo.RentalAgreements
        WHERE AssignmentID = 1
          AND StartDate = '2026-10-07'
    )
    BEGIN
        INSERT INTO dbo.RentalAgreements
        (
            AssignmentID,
            DailyRent,
            WeeklyOffDay,
            StartDate,
            EndDate,
            Notes
        )
        VALUES
        (
            1,
            600.00,
            N'Not Fixed',
            '2026-10-07',
            NULL,
            N'New agreement effective 2026-10-07. Daily records determine actual charges.'
        );
    END;

    -- عرض النتيجة
    SELECT *
    FROM dbo.RentalAgreements
    WHERE AssignmentID = 1
    ORDER BY StartDate;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;

    THROW;
END CATCH;

SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;
    BEGIN TRANSACTION; 

    -- التأكد من وجود الاتفاق الأول بالشكل المتوقع
    IF NOT EXISTS (
        SELECT 1
        FROM dbo.RentalAgreements
        WHERE AgreementID = 1
          AND AssignmentID = 1
          AND StartDate = '2026-09-29'
    )
    BEGIN
        THROW 50001, 'Agreement 1 does not match the expected data. No changes made.', 1;
    END;
    -- حماية: لا نغيّر الهيكل لو فيه بيانات موجودة
    IF EXISTS (SELECT 1 FROM dbo.VehicleDailyRecords)
        THROW 51001, 'VehicleDailyRecords is not empty. No changes made.', 1;

    IF EXISTS (SELECT 1 FROM dbo.DriverPayments)
        THROW 51002, 'DriverPayments is not empty. No changes made.', 1;

    -- منع وجود أكثر من اتفاق بنفس تاريخ البداية
    IF (
        SELECT COUNT(*)
        FROM dbo.RentalAgreements
        WHERE AssignmentID = 1
          AND StartDate = '2026-10-07'
    ) > 1
    -- 1. Rename EarnedRent to RentDue
    IF COL_LENGTH('dbo.VehicleDailyRecords', 'EarnedRent') IS NOT NULL
       AND COL_LENGTH('dbo.VehicleDailyRecords', 'RentDue') IS NULL
    BEGIN
        THROW 50002, 'Duplicate agreements found for 2026-10-07.', 1;
        EXEC sys.sp_rename
            'dbo.VehicleDailyRecords.EarnedRent',
            'RentDue',
            'COLUMN';
    END
    ELSE IF COL_LENGTH('dbo.VehicleDailyRecords', 'RentDue') IS NULL
    BEGIN
        THROW 51003, 'Could not find EarnedRent or RentDue column.', 1;
    END;

    -- تحديث شرط يوم الإجازة للسماح بـ Not Fixed
    ALTER TABLE dbo.RentalAgreements
    DROP CONSTRAINT CK_RentalAgreements_OffDay;

    ALTER TABLE dbo.RentalAgreements
    ADD CONSTRAINT CK_RentalAgreements_OffDay
    CHECK (
        WeeklyOffDay IN (
            N'Monday',
            N'Tuesday',
            N'Wednesday',
            N'Thursday',
            N'Friday',
            N'Saturday',
            N'Sunday',
            N'Not Fixed'
        )
    );
    -- 2. Add responsibility for the daily rent
    IF COL_LENGTH('dbo.VehicleDailyRecords', 'RentResponsibility') IS NULL
    BEGIN
        ALTER TABLE dbo.VehicleDailyRecords
        ADD RentResponsibility NVARCHAR(20) NOT NULL
            CONSTRAINT DF_VehicleDailyRecords_RentResponsibility
            DEFAULT N'Driver';

    -- تصحيح الاتفاق الأول
    UPDATE dbo.RentalAgreements
    SET
        DailyRent = 700.00,
        EndDate = '2026-10-06',
        WeeklyOffDay = N'Not Fixed'
    WHERE AgreementID = 1;
        ALTER TABLE dbo.VehicleDailyRecords
        ADD CONSTRAINT CK_VehicleDailyRecords_RentResponsibility
        CHECK (RentResponsibility IN (N'Driver', N'Company'));
    END;

    -- التأكد من عدم وجود اتفاق ثانٍ بقيم مختلفة
    IF EXISTS (
        SELECT 1
        FROM dbo.RentalAgreements
        WHERE AssignmentID = 1
          AND StartDate = '2026-10-07'
          AND (
              DailyRent <> 600.00
              OR EndDate IS NOT NULL
          )
    )
    -- 3. Rename payment date column
    IF COL_LENGTH('dbo.DriverPayments', 'PaymentDateTime') IS NOT NULL
       AND COL_LENGTH('dbo.DriverPayments', 'PaymentDate') IS NULL
    BEGIN
        THROW 50003, 'An agreement exists on 2026-10-07 but its data is different.', 1;
        EXEC sys.sp_rename
            'dbo.DriverPayments.PaymentDateTime',
            'PaymentDate',
            'COLUMN';
    END;

    -- إضافة الاتفاق الثاني إذا لم يكن موجوداً
    IF NOT EXISTS (
        SELECT 1
        FROM dbo.RentalAgreements
        WHERE AssignmentID = 1
          AND StartDate = '2026-10-07'
    )
    -- 4. Store the payment date without inventing an unknown time
    IF COL_LENGTH('dbo.DriverPayments', 'PaymentDate') IS NOT NULL
    BEGIN
        INSERT INTO dbo.RentalAgreements
        (
            AssignmentID,
            DailyRent,
            WeeklyOffDay,
            StartDate,
            EndDate,
            Notes
        )
        VALUES
        (
            1,
            600.00,
            N'Not Fixed',
            '2026-10-07',
            NULL,
            N'New agreement effective 2026-10-07. Daily records determine actual charges.'
        );
        ALTER TABLE dbo.DriverPayments
        ALTER COLUMN PaymentDate DATE NOT NULL;
    END
    ELSE
    BEGIN
        THROW 51004, 'Could not find the payment date column.', 1;
    END;

    -- عرض النتيجة
    SELECT *
    FROM dbo.RentalAgreements
    WHERE AssignmentID = 1
    ORDER BY StartDate;
    -- 5. Historical payment method may be unknown
    ALTER TABLE dbo.DriverPayments
    ALTER COLUMN PaymentMethod NVARCHAR(40) NULL;

    COMMIT TRANSACTION;

    PRINT 'Database structure updated successfully.';

    -- Display the updated columns
    SELECT
        TABLE_NAME,
        COLUMN_NAME,
        DATA_TYPE,
        IS_NULLABLE
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_NAME IN (
        'VehicleDailyRecords',
        'DriverPayments'
    )
    ORDER BY TABLE_NAME, ORDINAL_POSITION;

END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0


    USE CarrrDB;
GO

-- حالة الأعمدة والـ Default Constraints
SELECT
    t.name AS TableName,
    c.name AS ColumnName,
    TYPE_NAME(c.user_type_id) AS DataType,
    c.is_nullable AS IsNullable,
    dc.name AS DefaultConstraintName,
    dc.definition AS DefaultDefinition
FROM sys.tables t
JOIN sys.columns c
    ON t.object_id = c.object_id
LEFT JOIN sys.default_constraints dc
    ON c.default_object_id = dc.object_id
WHERE t.name IN (
    'VehicleDailyRecords',
    'DriverPayments'
)
ORDER BY t.name, c.column_id;

-- شروط الدفع والإيجار
SELECT
    OBJECT_NAME(parent_object_id) AS TableName,
    name AS ConstraintName,
    definition AS FullDefinition
FROM sys.check_constraints
WHERE parent_object_id IN (
    OBJECT_ID('dbo.VehicleDailyRecords'),
    OBJECT_ID('dbo.DriverPayments')
);
SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;

    -- حماية البيانات: إلغاء العملية لو فيه سجلات بالفعل
    IF EXISTS (SELECT 1 FROM dbo.VehicleDailyRecords)
        THROW 51001, 'Daily records exist. Migration cancelled.', 1;

    -- 1. إزالة القيد القديم المرتبط بـ EarnedRent
    IF EXISTS (
        SELECT 1
        FROM sys.check_constraints
        WHERE parent_object_id = OBJECT_ID('dbo.VehicleDailyRecords')
          AND name = 'CK_VehicleDailyRecords_Rent'
    )
    BEGIN
        ALTER TABLE dbo.VehicleDailyRecords
        DROP CONSTRAINT CK_VehicleDailyRecords_Rent;
    END;

    -- 2. تغيير اسم EarnedRent إلى RentDue
    IF COL_LENGTH('dbo.VehicleDailyRecords', 'EarnedRent') IS NOT NULL
       AND COL_LENGTH('dbo.VehicleDailyRecords', 'RentDue') IS NULL
    BEGIN
        EXEC sys.sp_rename
            N'dbo.VehicleDailyRecords.EarnedRent',
            N'RentDue',
            N'COLUMN';
    END;

    IF COL_LENGTH('dbo.VehicleDailyRecords', 'RentDue') IS NULL
        THROW 51002, 'RentDue column was not found.', 1;

    -- 3. إضافة قيد الإيجار المستحق
    IF NOT EXISTS (
        SELECT 1
        FROM sys.check_constraints
        WHERE parent_object_id = OBJECT_ID('dbo.VehicleDailyRecords')
          AND name = 'CK_VehicleDailyRecords_RentDue'
    )
    BEGIN
        EXEC sys.sp_executesql N'
            ALTER TABLE dbo.VehicleDailyRecords
            ADD CONSTRAINT CK_VehicleDailyRecords_RentDue
            CHECK (RentDue >= 0);
        ';
    END;

    -- 4. إضافة المسؤول عن الإيجار
    IF COL_LENGTH('dbo.VehicleDailyRecords', 'RentResponsibility') IS NULL
    BEGIN
        ALTER TABLE dbo.VehicleDailyRecords
        ADD RentResponsibility NVARCHAR(20) NOT NULL;
    END;

    -- 5. تحديد القيم المسموح بها
    IF NOT EXISTS (
        SELECT 1
        FROM sys.check_constraints
        WHERE parent_object_id = OBJECT_ID('dbo.VehicleDailyRecords')
          AND name = 'CK_VehicleDailyRecords_RentResponsibility'
    )
    BEGIN
        EXEC sys.sp_executesql N'
            ALTER TABLE dbo.VehicleDailyRecords
            ADD CONSTRAINT CK_VehicleDailyRecords_RentResponsibility
            CHECK (RentResponsibility IN (N''Driver'', N''Company''));
        ';
    END;

    COMMIT TRANSACTION;

    PRINT 'Daily rent structure updated successfully.';

    -- عرض الأعمدة الجديدة
    SELECT
        COLUMN_NAME,
        DATA_TYPE,
        IS_NULLABLE
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_NAME = 'VehicleDailyRecords'
    ORDER BY ORDINAL_POSITION;

END TRY
BEGIN CATCH

    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;

    THROW;

END CATCH;

BEGIN TRY
    BEGIN TRANSACTION;

    -- حماية البيانات: إلغاء العملية لو فيه سجلات بالفعل
    IF EXISTS (SELECT 1 FROM dbo.VehicleDailyRecords)
        THROW 51001, 'Daily records exist. Migration cancelled.', 1;

    -- 1. إزالة القيد القديم المرتبط بـ EarnedRent
    IF EXISTS (
        SELECT 1
        FROM sys.check_constraints
        WHERE parent_object_id = OBJECT_ID('dbo.VehicleDailyRecords')
          AND name = 'CK_VehicleDailyRecords_Rent'
    )
    -- تأكد أن تعديل جدول الأيام السابق تم بنجاح
    IF COL_LENGTH('dbo.VehicleDailyRecords', 'RentDue') IS NULL
       OR COL_LENGTH('dbo.VehicleDailyRecords', 'RentResponsibility') IS NULL
    BEGIN
        ALTER TABLE dbo.VehicleDailyRecords
        DROP CONSTRAINT CK_VehicleDailyRecords_Rent;
        THROW 52001,
        'Daily records migration is not complete. Check the previous step first.',
        1;
    END;

    -- 2. تغيير اسم EarnedRent إلى RentDue
    IF COL_LENGTH('dbo.VehicleDailyRecords', 'EarnedRent') IS NOT NULL
       AND COL_LENGTH('dbo.VehicleDailyRecords', 'RentDue') IS NULL
    BEGIN
        EXEC sys.sp_rename
            N'dbo.VehicleDailyRecords.EarnedRent',
            N'RentDue',
            N'COLUMN';
    END;
    --------------------------------------------------
    -- 1. Main expenses table
    --------------------------------------------------

    IF COL_LENGTH('dbo.VehicleDailyRecords', 'RentDue') IS NULL
        THROW 51002, 'RentDue column was not found.', 1;

    -- 3. إضافة قيد الإيجار المستحق
    IF NOT EXISTS (
        SELECT 1
        FROM sys.check_constraints
        WHERE parent_object_id = OBJECT_ID('dbo.VehicleDailyRecords')
          AND name = 'CK_VehicleDailyRecords_RentDue'
    )
    IF OBJECT_ID('dbo.VehicleExpenses', 'U') IS NULL
    BEGIN
        EXEC sys.sp_executesql N'
            ALTER TABLE dbo.VehicleDailyRecords
            ADD CONSTRAINT CK_VehicleDailyRecords_RentDue
            CHECK (RentDue >= 0);
        ';
        CREATE TABLE dbo.VehicleExpenses
        (
            ExpenseID INT IDENTITY(1,1) PRIMARY KEY,
            VehicleID INT NOT NULL,
            ExpenseDate DATE NOT NULL,
            ExpenseCategory NVARCHAR(50) NOT NULL,
            Description NVARCHAR(500) NULL,
            TotalAmount DECIMAL(10,2) NOT NULL,
            Notes NVARCHAR(500) NULL,

            CreatedAt DATETIME2(7) NOT NULL
                CONSTRAINT DF_VehicleExpenses_CreatedAt
                DEFAULT SYSDATETIME(),

            CONSTRAINT FK_VehicleExpenses_Vehicles
                FOREIGN KEY (VehicleID)
                REFERENCES dbo.Vehicles(VehicleID),

            CONSTRAINT CK_VehicleExpenses_TotalAmount
                CHECK (TotalAmount > 0)
        );
    END;

    -- 4. إضافة المسؤول عن الإيجار
    IF COL_LENGTH('dbo.VehicleDailyRecords', 'RentResponsibility') IS NULL
    --------------------------------------------------
    -- 2. Who actually paid the expense?
    --------------------------------------------------

    IF OBJECT_ID('dbo.VehicleExpensePayments', 'U') IS NULL
    BEGIN
        ALTER TABLE dbo.VehicleDailyRecords
        ADD RentResponsibility NVARCHAR(20) NOT NULL;
        CREATE TABLE dbo.VehicleExpensePayments
        (
            ExpensePaymentID INT IDENTITY(1,1) PRIMARY KEY,
            ExpenseID INT NOT NULL,
            PaymentDateTime DATETIME2(7) NOT NULL,
            PaidByParty NVARCHAR(20) NOT NULL,
            PaidByDriverID INT NULL,
            PaidByOwnerID INT NULL,
            Amount DECIMAL(10,2) NOT NULL,
            PaymentMethod NVARCHAR(40) NULL,
            Notes NVARCHAR(500) NULL,

            CreatedAt DATETIME2(7) NOT NULL
                CONSTRAINT DF_VehicleExpensePayments_CreatedAt
                DEFAULT SYSDATETIME(),

            CONSTRAINT FK_ExpensePayments_Expenses
                FOREIGN KEY (ExpenseID)
                REFERENCES dbo.VehicleExpenses(ExpenseID),

            CONSTRAINT FK_ExpensePayments_Drivers
                FOREIGN KEY (PaidByDriverID)
                REFERENCES dbo.Drivers(DriverID),

            CONSTRAINT FK_ExpensePayments_Owners
                FOREIGN KEY (PaidByOwnerID)
                REFERENCES dbo.Owners(OwnerID),

            CONSTRAINT CK_ExpensePayments_Amount
                CHECK (Amount > 0),

            CONSTRAINT CK_ExpensePayments_Payer
                CHECK
                (
                    (PaidByParty = N'Company'
                        AND PaidByDriverID IS NULL
                        AND PaidByOwnerID IS NULL)

                    OR

                    (PaidByParty = N'Driver'
                        AND PaidByDriverID IS NOT NULL
                        AND PaidByOwnerID IS NULL)

                    OR

                    (PaidByParty = N'Vehicle Owner'
                        AND PaidByDriverID IS NULL
                        AND PaidByOwnerID IS NOT NULL)

                    OR

                    (PaidByParty = N'Unknown'
                        AND PaidByDriverID IS NULL
                        AND PaidByOwnerID IS NULL)
                )
        );
    END;

    -- 5. تحديد القيم المسموح بها
    IF NOT EXISTS (
        SELECT 1
        FROM sys.check_constraints
        WHERE parent_object_id = OBJECT_ID('dbo.VehicleDailyRecords')
          AND name = 'CK_VehicleDailyRecords_RentResponsibility'
    )
    --------------------------------------------------
    -- 3. Who is financially responsible?
    --------------------------------------------------

    IF OBJECT_ID('dbo.VehicleExpenseAllocations', 'U') IS NULL
    BEGIN
        EXEC sys.sp_executesql N'
            ALTER TABLE dbo.VehicleDailyRecords
            ADD CONSTRAINT CK_VehicleDailyRecords_RentResponsibility
            CHECK (RentResponsibility IN (N''Driver'', N''Company''));
        ';
        CREATE TABLE dbo.VehicleExpenseAllocations
        (
            ExpenseAllocationID INT IDENTITY(1,1) PRIMARY KEY,
            ExpenseID INT NOT NULL,
            ResponsibleParty NVARCHAR(20) NOT NULL,
            ResponsibleDriverID INT NULL,
            ResponsibleOwnerID INT NULL,
            Amount DECIMAL(10,2) NOT NULL,
            Notes NVARCHAR(500) NULL,

            CreatedAt DATETIME2(7) NOT NULL
                CONSTRAINT DF_VehicleExpenseAllocations_CreatedAt
                DEFAULT SYSDATETIME(),

            CONSTRAINT FK_ExpenseAllocations_Expenses
                FOREIGN KEY (ExpenseID)
                REFERENCES dbo.VehicleExpenses(ExpenseID),

            CONSTRAINT FK_ExpenseAllocations_Drivers
                FOREIGN KEY (ResponsibleDriverID)
                REFERENCES dbo.Drivers(DriverID),

            CONSTRAINT FK_ExpenseAllocations_Owners
                FOREIGN KEY (ResponsibleOwnerID)
                REFERENCES dbo.Owners(OwnerID),

            CONSTRAINT CK_ExpenseAllocations_Amount
                CHECK (Amount > 0),

            CONSTRAINT CK_ExpenseAllocations_ResponsibleParty
                CHECK
                (
                    (ResponsibleParty = N'Company'
                        AND ResponsibleDriverID IS NULL
                        AND ResponsibleOwnerID IS NULL)

                    OR

                    (ResponsibleParty = N'Driver'
                        AND ResponsibleDriverID IS NOT NULL
                        AND ResponsibleOwnerID IS NULL)

                    OR

                    (ResponsibleParty = N'Vehicle Owner'
                        AND ResponsibleDriverID IS NULL
                        AND ResponsibleOwnerID IS NOT NULL)

                    OR

                    (ResponsibleParty = N'Unknown'
                        AND ResponsibleDriverID IS NULL
                        AND ResponsibleOwnerID IS NULL)
                )
        );
    END;

    COMMIT TRANSACTION;

    PRINT 'Daily rent structure updated successfully.';
    PRINT 'Expense tables created successfully.';

    -- عرض الأعمدة الجديدة
    SELECT
        COLUMN_NAME,
        DATA_TYPE,
        IS_NULLABLE
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_NAME = 'VehicleDailyRecords'
    ORDER BY ORDINAL_POSITION;
    SELECT name AS CreatedTable
    FROM sys.tables
    WHERE name IN
    (
        'VehicleExpenses',
        'VehicleExpensePayments',
        'VehicleExpenseAllocations'
    )
    ORDER BY name;

END TRY
BEGIN CATCH 


BEGIN TRY
    BEGIN TRANSACTION;

    -- تأكد أن تعديل جدول الأيام السابق تم بنجاح
    IF COL_LENGTH('dbo.VehicleDailyRecords', 'RentDue') IS NULL
       OR COL_LENGTH('dbo.VehicleDailyRecords', 'RentResponsibility') IS NULL
    -- 1. Daily reserve rate history
    IF OBJECT_ID('dbo.VehicleReserveRates', 'U') IS NULL
    BEGIN
        THROW 52001,
        'Daily records migration is not complete. Check the previous step first.',
        1;
    END;

    --------------------------------------------------
    -- 1. Main expenses table
    --------------------------------------------------

    IF OBJECT_ID('dbo.VehicleExpenses', 'U') IS NULL
    BEGIN
        CREATE TABLE dbo.VehicleExpenses
        CREATE TABLE dbo.VehicleReserveRates
        (
            ExpenseID INT IDENTITY(1,1) PRIMARY KEY,
            ReserveRateID INT IDENTITY(1,1) PRIMARY KEY,
            VehicleID INT NOT NULL,
            ExpenseDate DATE NOT NULL,
            ExpenseCategory NVARCHAR(50) NOT NULL,
            Description NVARCHAR(500) NULL,
            TotalAmount DECIMAL(10,2) NOT NULL,
            Notes NVARCHAR(500) NULL,
            DailyReserveAmount DECIMAL(10,2) NOT NULL,
            StartDate DATE NOT NULL,
            EndDate DATE NULL,

            CreatedAt DATETIME2(7) NOT NULL
                CONSTRAINT DF_VehicleExpenses_CreatedAt
                CONSTRAINT DF_VehicleReserveRates_CreatedAt
                DEFAULT SYSDATETIME(),

            CONSTRAINT FK_VehicleExpenses_Vehicles
            CONSTRAINT FK_VehicleReserveRates_Vehicles
                FOREIGN KEY (VehicleID)
                REFERENCES dbo.Vehicles(VehicleID),

            CONSTRAINT CK_VehicleExpenses_TotalAmount
                CHECK (TotalAmount > 0)
            CONSTRAINT CK_VehicleReserveRates_Amount
                CHECK (DailyReserveAmount >= 0),

            CONSTRAINT CK_VehicleReserveRates_Dates
                CHECK (EndDate IS NULL OR EndDate >= StartDate)
        );
    END;

    --------------------------------------------------
    -- 2. Who actually paid the expense?
    --------------------------------------------------

    IF OBJECT_ID('dbo.VehicleExpensePayments', 'U') IS NULL
    -- 2. Reserve financial transactions
    IF OBJECT_ID('dbo.VehicleReserveTransactions', 'U') IS NULL
    BEGIN
        CREATE TABLE dbo.VehicleExpensePayments
        CREATE TABLE dbo.VehicleReserveTransactions
        (
            ExpensePaymentID INT IDENTITY(1,1) PRIMARY KEY,
            ExpenseID INT NOT NULL,
            PaymentDateTime DATETIME2(7) NOT NULL,
            PaidByParty NVARCHAR(20) NOT NULL,
            PaidByDriverID INT NULL,
            PaidByOwnerID INT NULL,
            ReserveTransactionID INT IDENTITY(1,1) PRIMARY KEY,
            VehicleID INT NOT NULL,
            TransactionDate DATE NOT NULL,
            TransactionType NVARCHAR(20) NOT NULL,
            Amount DECIMAL(10,2) NOT NULL,
            PaymentMethod NVARCHAR(40) NULL,
            DailyRecordID INT NULL,
            ExpenseID INT NULL,
            Notes NVARCHAR(500) NULL,

            CreatedAt DATETIME2(7) NOT NULL
                CONSTRAINT DF_VehicleExpensePayments_CreatedAt
                CONSTRAINT DF_VehicleReserveTransactions_CreatedAt
                DEFAULT SYSDATETIME(),

            CONSTRAINT FK_ExpensePayments_Expenses
                FOREIGN KEY (ExpenseID)
                REFERENCES dbo.VehicleExpenses(ExpenseID),
            CONSTRAINT FK_VehicleReserveTransactions_Vehicles
                FOREIGN KEY (VehicleID)
                REFERENCES dbo.Vehicles(VehicleID),

            CONSTRAINT FK_ExpensePayments_Drivers
                FOREIGN KEY (PaidByDriverID)
                REFERENCES dbo.Drivers(DriverID),
            CONSTRAINT FK_VehicleReserveTransactions_DailyRecords
                FOREIGN KEY (DailyRecordID)
                REFERENCES dbo.VehicleDailyRecords(DailyRecordID),

            CONSTRAINT FK_ExpensePayments_Owners
                FOREIGN KEY (PaidByOwnerID)
                REFERENCES dbo.Owners(OwnerID),
            CONSTRAINT FK_VehicleReserveTransactions_Expenses
                FOREIGN KEY (ExpenseID)
                REFERENCES dbo.VehicleExpenses(ExpenseID),

            CONSTRAINT CK_ExpensePayments_Amount
            CONSTRAINT CK_VehicleReserveTransactions_Amount
                CHECK (Amount > 0),

            CONSTRAINT CK_ExpensePayments_Payer
            CONSTRAINT CK_VehicleReserveTransactions_Type
                CHECK
                (
                    (PaidByParty = N'Company'
                        AND PaidByDriverID IS NULL
                        AND PaidByOwnerID IS NULL)

                    OR

                    (PaidByParty = N'Driver'
                        AND PaidByDriverID IS NOT NULL
                        AND PaidByOwnerID IS NULL)

                    OR

                    (PaidByParty = N'Vehicle Owner'
                        AND PaidByDriverID IS NULL
                        AND PaidByOwnerID IS NOT NULL)

                    (
                        TransactionType = N'Contribution'
                        AND DailyRecordID IS NOT NULL
                        AND ExpenseID IS NULL
                    )
                    OR

                    (PaidByParty = N'Unknown'
                        AND PaidByDriverID IS NULL
                        AND PaidByOwnerID IS NULL)
                    (
                        TransactionType = N'Withdrawal'
                        AND DailyRecordID IS NULL
                        AND ExpenseID IS NOT NULL
                    )
                )
        );
    END;

    --------------------------------------------------
    -- 3. Who is financially responsible?
    --------------------------------------------------

    IF OBJECT_ID('dbo.VehicleExpenseAllocations', 'U') IS NULL
    -- منع إضافة احتياطي مرتين لنفس اليوم
    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE object_id = OBJECT_ID('dbo.VehicleReserveTransactions')
          AND name = 'UX_Reserve_Contribution_Per_Day'
    )
    BEGIN
        CREATE TABLE dbo.VehicleExpenseAllocations
        (
            ExpenseAllocationID INT IDENTITY(1,1) PRIMARY KEY,
            ExpenseID INT NOT NULL,
            ResponsibleParty NVARCHAR(20) NOT NULL,
            ResponsibleDriverID INT NULL,
            ResponsibleOwnerID INT NULL,
            Amount DECIMAL(10,2) NOT NULL,
            Notes NVARCHAR(500) NULL,

            CreatedAt DATETIME2(7) NOT NULL
                CONSTRAINT DF_VehicleExpenseAllocations_CreatedAt
                DEFAULT SYSDATETIME(),

            CONSTRAINT FK_ExpenseAllocations_Expenses
                FOREIGN KEY (ExpenseID)
                REFERENCES dbo.VehicleExpenses(ExpenseID),

            CONSTRAINT FK_ExpenseAllocations_Drivers
                FOREIGN KEY (ResponsibleDriverID)
                REFERENCES dbo.Drivers(DriverID),

            CONSTRAINT FK_ExpenseAllocations_Owners
                FOREIGN KEY (ResponsibleOwnerID)
                REFERENCES dbo.Owners(OwnerID),

            CONSTRAINT CK_ExpenseAllocations_Amount
                CHECK (Amount > 0),

            CONSTRAINT CK_ExpenseAllocations_ResponsibleParty
                CHECK
                (
                    (ResponsibleParty = N'Company'
                        AND ResponsibleDriverID IS NULL
                        AND ResponsibleOwnerID IS NULL)

                    OR

                    (ResponsibleParty = N'Driver'
                        AND ResponsibleDriverID IS NOT NULL
                        AND ResponsibleOwnerID IS NULL)

                    OR

                    (ResponsibleParty = N'Vehicle Owner'
                        AND ResponsibleDriverID IS NULL
                        AND ResponsibleOwnerID IS NOT NULL)

                    OR
        CREATE UNIQUE INDEX UX_Reserve_Contribution_Per_Day
        ON dbo.VehicleReserveTransactions(DailyRecordID)
        WHERE TransactionType = N'Contribution';
    END;

                    (ResponsibleParty = N'Unknown'
                        AND ResponsibleDriverID IS NULL
                        AND ResponsibleOwnerID IS NULL)
                )
        );
    -- تسريع مراجعة حركة احتياطي كل عربية
    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE object_id = OBJECT_ID('dbo.VehicleReserveTransactions')
          AND name = 'IX_ReserveTransactions_Vehicle_Date'
    )
    BEGIN
        CREATE INDEX IX_ReserveTransactions_Vehicle_Date
        ON dbo.VehicleReserveTransactions(VehicleID, TransactionDate);
    END;

    COMMIT TRANSACTION;

    PRINT 'Expense tables created successfully.';
    PRINT 'Vehicle reserve tables created successfully.';

    SELECT name AS CreatedTable
    FROM sys.tables
    WHERE name IN
    (
        'VehicleExpenses',
        'VehicleExpensePayments',
        'VehicleExpenseAllocations'
        'VehicleReserveRates',
        'VehicleReserveTransactions'
    )
    ORDER BY name;


    USE CarrrDB;
GO

SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;

    -- 1. Daily reserve rate history
    IF OBJECT_ID('dbo.VehicleReserveRates', 'U') IS NULL
    BEGIN
        CREATE TABLE dbo.VehicleReserveRates
        (
            ReserveRateID INT IDENTITY(1,1) PRIMARY KEY,
            VehicleID INT NOT NULL,
            DailyReserveAmount DECIMAL(10,2) NOT NULL,
            StartDate DATE NOT NULL,
            EndDate DATE NULL,

            CreatedAt DATETIME2(7) NOT NULL
                CONSTRAINT DF_VehicleReserveRates_CreatedAt
                DEFAULT SYSDATETIME(),

            CONSTRAINT FK_VehicleReserveRates_Vehicles
                FOREIGN KEY (VehicleID)
                REFERENCES dbo.Vehicles(VehicleID),

            CONSTRAINT CK_VehicleReserveRates_Amount
                CHECK (DailyReserveAmount >= 0),

            CONSTRAINT CK_VehicleReserveRates_Dates
                CHECK (EndDate IS NULL OR EndDate >= StartDate)
        );
    END;

    -- 2. Reserve financial transactions
    IF OBJECT_ID('dbo.VehicleReserveTransactions', 'U') IS NULL
    BEGIN
        CREATE TABLE dbo.VehicleReserveTransactions
        (
            ReserveTransactionID INT IDENTITY(1,1) PRIMARY KEY,
            VehicleID INT NOT NULL,
            TransactionDate DATE NOT NULL,
            TransactionType NVARCHAR(20) NOT NULL,
            Amount DECIMAL(10,2) NOT NULL,
            DailyRecordID INT NULL,
            ExpenseID INT NULL,
            Notes NVARCHAR(500) NULL,

            CreatedAt DATETIME2(7) NOT NULL
                CONSTRAINT DF_VehicleReserveTransactions_CreatedAt
                DEFAULT SYSDATETIME(),

            CONSTRAINT FK_VehicleReserveTransactions_Vehicles
                FOREIGN KEY (VehicleID)
                REFERENCES dbo.Vehicles(VehicleID),

            CONSTRAINT FK_VehicleReserveTransactions_DailyRecords
                FOREIGN KEY (DailyRecordID)
                REFERENCES dbo.VehicleDailyRecords(DailyRecordID),

            CONSTRAINT FK_VehicleReserveTransactions_Expenses
                FOREIGN KEY (ExpenseID)
                REFERENCES dbo.VehicleExpenses(ExpenseID),

            CONSTRAINT CK_VehicleReserveTransactions_Amount
                CHECK (Amount > 0),

            CONSTRAINT CK_VehicleReserveTransactions_Type
                CHECK
                (
                    (
                        TransactionType = N'Contribution'
                        AND DailyRecordID IS NOT NULL
                        AND ExpenseID IS NULL
                    )
                    OR
                    (
                        TransactionType = N'Withdrawal'
                        AND DailyRecordID IS NULL
                        AND ExpenseID IS NOT NULL
                    )
                )
        );
    END;

    -- منع إضافة احتياطي مرتين لنفس اليوم
    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE object_id = OBJECT_ID('dbo.VehicleReserveTransactions')
          AND name = 'UX_Reserve_Contribution_Per_Day'
    )
    BEGIN
        CREATE UNIQUE INDEX UX_Reserve_Contribution_Per_Day
        ON dbo.VehicleReserveTransactions(DailyRecordID)
        WHERE TransactionType = N'Contribution';
    END;

    -- تسريع مراجعة حركة احتياطي كل عربية
    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE object_id = OBJECT_ID('dbo.VehicleReserveTransactions')
          AND name = 'IX_ReserveTransactions_Vehicle_Date'
    )
    BEGIN
        CREATE INDEX IX_ReserveTransactions_Vehicle_Date
        ON dbo.VehicleReserveTransactions(VehicleID, TransactionDate);
    END;

    COMMIT TRANSACTION;

    PRINT 'Vehicle reserve tables created successfully.';

    SELECT name AS CreatedTable
    FROM sys.tables
    WHERE name IN
IF OBJECT_ID('dbo.DriverRefunds', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.DriverRefunds
    (
        'VehicleReserveRates',
        'VehicleReserveTransactions'
    )
    ORDER BY name;

END TRY
BEGIN CATCH

    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;

    THROW;

END CATCH;
        RefundID INT IDENTITY(1,1) PRIMARY KEY,
        DriverID INT NOT NULL,
        Amount DECIMAL(10,2) NOT NULL,
        RefundDateTime DATETIME2(7) NOT NULL,
        RefundMethod NVARCHAR(40) NULL,
        Notes NVARCHAR(500) NULL,

        CreatedAt DATETIME2(7) NOT NULL
            CONSTRAINT DF_DriverRefunds_CreatedAt
            DEFAULT SYSDATETIME(),

        CONSTRAINT FK_DriverRefunds_Drivers
            FOREIGN KEY (DriverID)
            REFERENCES dbo.Drivers(DriverID),

        CONSTRAINT CK_DriverRefunds_Amount
            CHECK (Amount > 0)
    );
END;
GO

USE CarrrDB;
GO

IF OBJECT_ID('dbo.DriverRefunds', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.DriverRefunds
    (
        RefundID INT IDENTITY(1,1) PRIMARY KEY,
        DriverID INT NOT NULL,
        Amount DECIMAL(10,2) NOT NULL,
        RefundDateTime DATETIME2(7) NOT NULL,
        RefundMethod NVARCHAR(40) NULL,
        Notes NVARCHAR(500) NULL,

        CreatedAt DATETIME2(7) NOT NULL
            CONSTRAINT DF_DriverRefunds_CreatedAt
            DEFAULT SYSDATETIME(),

        CONSTRAINT FK_DriverRefunds_Drivers
            FOREIGN KEY (DriverID)
            REFERENCES dbo.Drivers(DriverID),

        CONSTRAINT CK_DriverRefunds_Amount
            CHECK (Amount > 0)
    );
END;
CREATE OR ALTER VIEW dbo.vw_DriverBalances
AS

WITH DriverMovements AS
(
    -- Rent charged to the driver
    SELECT
        DriverID = da.DriverID,
        MovementType = N'Rent Charge',
        Amount = -vdr.RentDue
    FROM dbo.VehicleDailyRecords vdr
    INNER JOIN dbo.DriverAssignments da
        ON vdr.VehicleID = da.VehicleID
    WHERE vdr.RentResponsibility = N'Driver'
      AND vdr.RecordDate >= CAST(da.StartDateTime AS DATE)
      AND (
            da.EndDateTime IS NULL
            OR vdr.RecordDate <= CAST(da.EndDateTime AS DATE)
          )

    UNION ALL

    -- Expenses financially assigned to the driver
    SELECT
        ResponsibleDriverID,
        N'Responsible Expense',
        -Amount
    FROM dbo.VehicleExpenseAllocations
    WHERE ResponsibleParty = N'Driver'
      AND ResponsibleDriverID IS NOT NULL

    UNION ALL

    -- Money paid by the driver to the company
    SELECT
        DriverID,
        N'Payment To Company',
        Amount
    FROM dbo.DriverPayments

    UNION ALL

    -- Expenses paid directly by the driver
    SELECT
        PaidByDriverID,
        N'Expense Paid By Driver',
        Amount
    FROM dbo.VehicleExpensePayments
    WHERE PaidByParty = N'Driver'
      AND PaidByDriverID IS NOT NULL

    UNION ALL

    -- Refunds paid by the company to the driver
    SELECT
        DriverID,
        N'Refund',
        -Amount
    FROM dbo.DriverRefunds
),

DriverTotals AS
(
    SELECT
        DriverID,

        SUM(CASE
            WHEN MovementType IN (N'Rent Charge', N'Responsible Expense')
            THEN -Amount ELSE 0
        END) AS TotalCharges,

        SUM(CASE
            WHEN MovementType = N'Payment To Company'
            THEN Amount ELSE 0
        END) AS PaymentsToCompany,

        SUM(CASE
            WHEN MovementType = N'Expense Paid By Driver'
            THEN Amount ELSE 0
        END) AS ExpensesPaidByDriver,

        SUM(CASE
            WHEN MovementType = N'Refund'
            THEN -Amount ELSE 0
        END) AS RefundsToDriver,

        SUM(Amount) AS NetBalance

    FROM DriverMovements
    GROUP BY DriverID
)

SELECT
    d.DriverID,
    d.FullName,

    COALESCE(t.TotalCharges, 0) AS TotalCharges,
    COALESCE(t.PaymentsToCompany, 0) AS PaymentsToCompany,
    COALESCE(t.ExpensesPaidByDriver, 0) AS ExpensesPaidByDriver,
    COALESCE(t.RefundsToDriver, 0) AS RefundsToDriver,

    COALESCE(t.NetBalance, 0) AS CurrentBalance,

    CASE
        WHEN COALESCE(t.NetBalance, 0) < -1000
            THEN N'Red'
        WHEN COALESCE(t.NetBalance, 0) < 0
            THEN N'Yellow'
        WHEN COALESCE(t.NetBalance, 0) = 0
            THEN N'Green'
        ELSE N'Company Owes Driver'
    END AS BalanceStatus

FROM dbo.Drivers d
LEFT JOIN DriverTotals t
    ON d.DriverID = t.DriverID;
GO

