/*
    CARRRR — ISOLATED TEST DATABASE SETUP
    -------------------------------------
    This copy creates and uses CarrrDB_Test only.
    It does not create, switch to, or modify CarrrDB.

    Run this file only when you intend to create a fresh test database.
    If CarrrDB_Test already exists, this script will reuse it and skip
    existing tables/indexes; it is not a reset script.
*/


USE master;
GO

IF DB_ID(N'CarrrDB_Test') IS NULL
BEGIN
    CREATE DATABASE CarrrDB_Test;
END;
GO

USE CarrrDB_Test;
GO

SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

/* =========================================================
   1. OWNERS
   ========================================================= */

IF OBJECT_ID(N'dbo.Owners', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Owners
    (
        OwnerID INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_Owners PRIMARY KEY,
        FullName NVARCHAR(100) NOT NULL,
        MobileNumber VARCHAR(20) NOT NULL,
        NationalID VARCHAR(20) NULL,
        Address NVARCHAR(250) NULL
    );
END;
GO

/* =========================================================
   2. VEHICLES
   ========================================================= */

IF OBJECT_ID(N'dbo.Vehicles', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Vehicles
    (
        VehicleID INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_Vehicles PRIMARY KEY,
        Brand NVARCHAR(50) NOT NULL,
        Model NVARCHAR(50) NOT NULL,
        VehicleYear INT NOT NULL,
        ChassisNumber VARCHAR(50) NOT NULL,
        EngineNumber VARCHAR(50) NOT NULL,
        LicensePlate NVARCHAR(30) NOT NULL,
        LicenseExpiryDate DATE NOT NULL,
        OwnershipType VARCHAR(20) NOT NULL,
        OwnerID INT NULL,
        IsArchived BIT NOT NULL CONSTRAINT DF_Vehicles_IsArchived DEFAULT (0),
        ArchivedAt DATETIME2 NULL,

        CONSTRAINT UQ_Vehicles_ChassisNumber UNIQUE (ChassisNumber),
        CONSTRAINT UQ_Vehicles_EngineNumber UNIQUE (EngineNumber),
        CONSTRAINT UQ_Vehicles_LicensePlate UNIQUE (LicensePlate),

        CONSTRAINT FK_Vehicles_Owners
            FOREIGN KEY (OwnerID) REFERENCES dbo.Owners(OwnerID),

        CONSTRAINT CK_Vehicles_OwnershipType
            CHECK (OwnershipType IN ('Company-Owned', 'Managed')),

        CONSTRAINT CK_Vehicles_Owner
            CHECK
            (
                (OwnershipType = 'Managed' AND OwnerID IS NOT NULL)
                OR
                (OwnershipType = 'Company-Owned' AND OwnerID IS NULL)
            )
    );
END;
GO

/* One owner may manage multiple vehicles.
   Keep a NON-UNIQUE index for owner-to-vehicle lookups. */
IF NOT EXISTS
(
    SELECT 1
    FROM sys.indexes
    WHERE object_id = OBJECT_ID(N'dbo.Vehicles')
      AND name = N'IX_Vehicles_OwnerID'
)
BEGIN
    CREATE INDEX IX_Vehicles_OwnerID
        ON dbo.Vehicles(OwnerID);
END;
GO

/* =========================================================
   3. DRIVERS
   ========================================================= */

IF OBJECT_ID(N'dbo.Drivers', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Drivers
    (
        DriverID INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_Drivers PRIMARY KEY,
        FullName NVARCHAR(100) NOT NULL,
        MobileNumber VARCHAR(20) NOT NULL,
        NationalID VARCHAR(20) NULL,
        Address NVARCHAR(250) NULL,
        EmergencyContact VARCHAR(20) NULL,
        LicenseNumber VARCHAR(50) NOT NULL,
        LicenseExpiryDate DATE NULL,
        IsArchived BIT NOT NULL CONSTRAINT DF_Drivers_IsArchived DEFAULT (0),
        ArchivedAt DATETIME2 NULL
    );
END;
GO

/* =========================================================
   4. DRIVER ASSIGNMENTS
   ========================================================= */

IF OBJECT_ID(N'dbo.DriverAssignments', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.DriverAssignments
    (
        AssignmentID INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_DriverAssignments PRIMARY KEY,
        VehicleID INT NOT NULL,
        DriverID INT NOT NULL,
        StartDateTime DATETIME2 NOT NULL,
        EndDateTime DATETIME2 NULL,

        CONSTRAINT FK_Assignments_Vehicles
            FOREIGN KEY (VehicleID) REFERENCES dbo.Vehicles(VehicleID),

        CONSTRAINT FK_Assignments_Drivers
            FOREIGN KEY (DriverID) REFERENCES dbo.Drivers(DriverID),

        CONSTRAINT CK_Assignment_Dates
            CHECK (EndDateTime IS NULL OR EndDateTime >= StartDateTime)
    );
END;
GO

IF NOT EXISTS
(
    SELECT 1
    FROM sys.indexes
    WHERE object_id = OBJECT_ID(N'dbo.DriverAssignments')
      AND name = N'UX_One_Active_Driver_Per_Vehicle'
)
BEGIN
    CREATE UNIQUE INDEX UX_One_Active_Driver_Per_Vehicle
        ON dbo.DriverAssignments(VehicleID)
        WHERE EndDateTime IS NULL;
END;
GO

/* =========================================================
   5. RENTAL AGREEMENTS
   ========================================================= */

IF OBJECT_ID(N'dbo.RentalAgreements', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.RentalAgreements
    (
        AgreementID INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_RentalAgreements PRIMARY KEY,
        AssignmentID INT NOT NULL,
        DailyRent DECIMAL(10,2) NOT NULL,
        WeeklyOffDay NVARCHAR(10) NOT NULL,
        StartDate DATE NOT NULL,
        EndDate DATE NULL,
        Notes NVARCHAR(250) NULL,

        CONSTRAINT FK_RentalAgreements_Assignments
            FOREIGN KEY (AssignmentID)
            REFERENCES dbo.DriverAssignments(AssignmentID),

        CONSTRAINT CK_RentalAgreements_DailyRent
            CHECK (DailyRent > 0),

        CONSTRAINT CK_RentalAgreements_Dates
            CHECK (EndDate IS NULL OR EndDate >= StartDate),

        CONSTRAINT CK_RentalAgreements_OffDay
            CHECK
            (
                WeeklyOffDay IN
                (
                    N'Monday', N'Tuesday', N'Wednesday', N'Thursday',
                    N'Friday', N'Saturday', N'Sunday', N'Not Fixed'
                )
            )
    );
END;
GO

IF NOT EXISTS
(
    SELECT 1
    FROM sys.indexes
    WHERE object_id = OBJECT_ID(N'dbo.RentalAgreements')
      AND name = N'UX_One_Active_RentalAgreement'
)
BEGIN
    CREATE UNIQUE INDEX UX_One_Active_RentalAgreement
        ON dbo.RentalAgreements(AssignmentID)
        WHERE EndDate IS NULL;
END;
GO

/* =========================================================
   6. VEHICLE DAILY RECORDS
   Final column names from the later project changes:
     EarnedRent -> RentDue
     RentResponsibility: Driver / Company
   ========================================================= */

IF OBJECT_ID(N'dbo.VehicleDailyRecords', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.VehicleDailyRecords
    (
        DailyRecordID INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_VehicleDailyRecords PRIMARY KEY,
        VehicleID INT NOT NULL,
        AgreementID INT NULL,
        RecordDate DATE NOT NULL,
        DayStatus NVARCHAR(20) NOT NULL,
        RentDue DECIMAL(10,2) NOT NULL
            CONSTRAINT DF_VehicleDailyRecords_RentDue DEFAULT (0),
        AmountPaid DECIMAL(10,2) NOT NULL
            CONSTRAINT DF_VehicleDailyRecords_AmountPaid DEFAULT (0),
        RentResponsibility NVARCHAR(20) NOT NULL
            CONSTRAINT DF_VehicleDailyRecords_RentResponsibility DEFAULT (N'Driver'),
        Notes NVARCHAR(250) NULL,
        CreatedAt DATETIME2 NOT NULL
            CONSTRAINT DF_VehicleDailyRecords_CreatedAt DEFAULT SYSDATETIME(),

        CONSTRAINT FK_DailyRecords_Vehicles
            FOREIGN KEY (VehicleID) REFERENCES dbo.Vehicles(VehicleID),

        CONSTRAINT FK_DailyRecords_Agreements
            FOREIGN KEY (AgreementID) REFERENCES dbo.RentalAgreements(AgreementID),

        CONSTRAINT UQ_VehicleDailyRecords_Date
            UNIQUE (VehicleID, RecordDate),

        CONSTRAINT CK_VehicleDailyRecords_Status
            CHECK
            (
                DayStatus IN
                (
                    N'Working Day',
                    N'Maintenance Day',
                    N'Off Day'
                )
            ),

        CONSTRAINT CK_VehicleDailyRecords_RentDue
            CHECK (RentDue >= 0),

        CONSTRAINT CK_VehicleDailyRecords_AmountPaid
            CHECK (AmountPaid >= 0 AND AmountPaid <= RentDue),

        CONSTRAINT CK_VehicleDailyRecords_RentResponsibility
            CHECK (RentResponsibility IN (N'Driver', N'Company'))
    );
END;
GO

/* =========================================================
   7. DRIVER PAYMENTS
   Final project structure:
     PaymentDate is DATE and required.
     PaymentMethod is nullable because historical method may be unknown.
   ========================================================= */

IF OBJECT_ID(N'dbo.DriverPayments', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.DriverPayments
    (
        PaymentID INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_DriverPayments PRIMARY KEY,
        DriverID INT NOT NULL,
        Amount DECIMAL(10,2) NOT NULL,
        PaymentMethod NVARCHAR(40) NULL,
        PaymentDate DATE NOT NULL,
        Notes NVARCHAR(250) NULL,
        CreatedAt DATETIME2 NOT NULL
            CONSTRAINT DF_DriverPayments_CreatedAt DEFAULT SYSDATETIME(),

        CONSTRAINT FK_DriverPayments_Drivers
            FOREIGN KEY (DriverID) REFERENCES dbo.Drivers(DriverID),

        CONSTRAINT CK_DriverPayments_Amount
            CHECK (Amount > 0)
    );
END;
GO

/* =========================================================
   8. VEHICLE EXPENSES
   ========================================================= */

IF OBJECT_ID(N'dbo.VehicleExpenses', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.VehicleExpenses
    (
        ExpenseID INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_VehicleExpenses PRIMARY KEY,
        VehicleID INT NOT NULL,
        ExpenseDate DATE NOT NULL,
        ExpenseCategory NVARCHAR(50) NOT NULL,
        Description NVARCHAR(500) NULL,
        TotalAmount DECIMAL(10,2) NOT NULL,
        Notes NVARCHAR(500) NULL,
        CreatedAt DATETIME2(7) NOT NULL
            CONSTRAINT DF_VehicleExpenses_CreatedAt DEFAULT SYSDATETIME(),

        CONSTRAINT FK_VehicleExpenses_Vehicles
            FOREIGN KEY (VehicleID) REFERENCES dbo.Vehicles(VehicleID),

        CONSTRAINT CK_VehicleExpenses_TotalAmount
            CHECK (TotalAmount > 0)
    );
END;
GO

/* =========================================================
   9. VEHICLE EXPENSE PAYMENTS
   ========================================================= */

IF OBJECT_ID(N'dbo.VehicleExpensePayments', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.VehicleExpensePayments
    (
        ExpensePaymentID INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_VehicleExpensePayments PRIMARY KEY,
        ExpenseID INT NOT NULL,
        PaymentDateTime DATETIME2(7) NOT NULL,
        PaidByParty NVARCHAR(20) NOT NULL,
        PaidByDriverID INT NULL,
        PaidByOwnerID INT NULL,
        Amount DECIMAL(10,2) NOT NULL,
        PaymentMethod NVARCHAR(40) NULL,
        Notes NVARCHAR(500) NULL,
        CreatedAt DATETIME2(7) NOT NULL
            CONSTRAINT DF_VehicleExpensePayments_CreatedAt DEFAULT SYSDATETIME(),

        CONSTRAINT FK_ExpensePayments_Expenses
            FOREIGN KEY (ExpenseID) REFERENCES dbo.VehicleExpenses(ExpenseID),

        CONSTRAINT FK_ExpensePayments_Drivers
            FOREIGN KEY (PaidByDriverID) REFERENCES dbo.Drivers(DriverID),

        CONSTRAINT FK_ExpensePayments_Owners
            FOREIGN KEY (PaidByOwnerID) REFERENCES dbo.Owners(OwnerID),

        CONSTRAINT CK_ExpensePayments_Amount
            CHECK (Amount > 0),

        CONSTRAINT CK_ExpensePayments_Payer
            CHECK
            (
                (PaidByParty = N'Company'
                    AND PaidByDriverID IS NULL AND PaidByOwnerID IS NULL)
                OR
                (PaidByParty = N'Driver'
                    AND PaidByDriverID IS NOT NULL AND PaidByOwnerID IS NULL)
                OR
                (PaidByParty = N'Vehicle Owner'
                    AND PaidByDriverID IS NULL AND PaidByOwnerID IS NOT NULL)
                OR
                (PaidByParty = N'Unknown'
                    AND PaidByDriverID IS NULL AND PaidByOwnerID IS NULL)
            )
    );
END;
GO

/* =========================================================
   10. VEHICLE EXPENSE ALLOCATIONS
   ========================================================= */

IF OBJECT_ID(N'dbo.VehicleExpenseAllocations', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.VehicleExpenseAllocations
    (
        ExpenseAllocationID INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_VehicleExpenseAllocations PRIMARY KEY,
        ExpenseID INT NOT NULL,
        ResponsibleParty NVARCHAR(20) NOT NULL,
        ResponsibleDriverID INT NULL,
        ResponsibleOwnerID INT NULL,
        Amount DECIMAL(10,2) NOT NULL,
        Notes NVARCHAR(500) NULL,
        CreatedAt DATETIME2(7) NOT NULL
            CONSTRAINT DF_VehicleExpenseAllocations_CreatedAt DEFAULT SYSDATETIME(),

        CONSTRAINT FK_ExpenseAllocations_Expenses
            FOREIGN KEY (ExpenseID) REFERENCES dbo.VehicleExpenses(ExpenseID),

        CONSTRAINT FK_ExpenseAllocations_Drivers
            FOREIGN KEY (ResponsibleDriverID) REFERENCES dbo.Drivers(DriverID),

        CONSTRAINT FK_ExpenseAllocations_Owners
            FOREIGN KEY (ResponsibleOwnerID) REFERENCES dbo.Owners(OwnerID),

        CONSTRAINT CK_ExpenseAllocations_Amount
            CHECK (Amount > 0),

        CONSTRAINT CK_ExpenseAllocations_ResponsibleParty
            CHECK
            (
                (ResponsibleParty = N'Company'
                    AND ResponsibleDriverID IS NULL AND ResponsibleOwnerID IS NULL)
                OR
                (ResponsibleParty = N'Driver'
                    AND ResponsibleDriverID IS NOT NULL AND ResponsibleOwnerID IS NULL)
                OR
                (ResponsibleParty = N'Vehicle Owner'
                    AND ResponsibleDriverID IS NULL AND ResponsibleOwnerID IS NOT NULL)
                OR
                (ResponsibleParty = N'Unknown'
                    AND ResponsibleDriverID IS NULL AND ResponsibleOwnerID IS NULL)
            )
    );
END;
GO

/* =========================================================
   11. VEHICLE RESERVE RATES
   ========================================================= */

IF OBJECT_ID(N'dbo.VehicleReserveRates', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.VehicleReserveRates
    (
        ReserveRateID INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_VehicleReserveRates PRIMARY KEY,
        VehicleID INT NOT NULL,
        DailyReserveAmount DECIMAL(10,2) NOT NULL,
        StartDate DATE NOT NULL,
        EndDate DATE NULL,
        CreatedAt DATETIME2(7) NOT NULL
            CONSTRAINT DF_VehicleReserveRates_CreatedAt DEFAULT SYSDATETIME(),

        CONSTRAINT FK_VehicleReserveRates_Vehicles
            FOREIGN KEY (VehicleID) REFERENCES dbo.Vehicles(VehicleID),

        CONSTRAINT CK_VehicleReserveRates_Amount
            CHECK (DailyReserveAmount >= 0),

        CONSTRAINT CK_VehicleReserveRates_Dates
            CHECK (EndDate IS NULL OR EndDate >= StartDate)
    );
END;
GO

/* =========================================================
   12. VEHICLE RESERVE TRANSACTIONS
   ========================================================= */

IF OBJECT_ID(N'dbo.VehicleReserveTransactions', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.VehicleReserveTransactions
    (
        ReserveTransactionID INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_VehicleReserveTransactions PRIMARY KEY,
        VehicleID INT NOT NULL,
        TransactionDate DATE NOT NULL,
        TransactionType NVARCHAR(20) NOT NULL,
        Amount DECIMAL(10,2) NOT NULL,
        DailyRecordID INT NULL,
        ExpenseID INT NULL,
        Notes NVARCHAR(500) NULL,
        CreatedAt DATETIME2(7) NOT NULL
            CONSTRAINT DF_VehicleReserveTransactions_CreatedAt DEFAULT SYSDATETIME(),

        CONSTRAINT FK_VehicleReserveTransactions_Vehicles
            FOREIGN KEY (VehicleID) REFERENCES dbo.Vehicles(VehicleID),

        CONSTRAINT FK_VehicleReserveTransactions_DailyRecords
            FOREIGN KEY (DailyRecordID)
            REFERENCES dbo.VehicleDailyRecords(DailyRecordID),

        CONSTRAINT FK_VehicleReserveTransactions_Expenses
            FOREIGN KEY (ExpenseID) REFERENCES dbo.VehicleExpenses(ExpenseID),

        CONSTRAINT CK_VehicleReserveTransactions_Amount
            CHECK (Amount > 0),

        CONSTRAINT CK_VehicleReserveTransactions_Type
            CHECK
            (
                (TransactionType = N'Contribution'
                    AND DailyRecordID IS NOT NULL AND ExpenseID IS NULL)
                OR
                (TransactionType = N'Withdrawal'
                    AND DailyRecordID IS NULL AND ExpenseID IS NOT NULL)
            )
    );
END;
GO

IF NOT EXISTS
(
    SELECT 1
    FROM sys.indexes
    WHERE object_id = OBJECT_ID(N'dbo.VehicleReserveTransactions')
      AND name = N'UX_Reserve_Contribution_Per_Day'
)
BEGIN
    CREATE UNIQUE INDEX UX_Reserve_Contribution_Per_Day
        ON dbo.VehicleReserveTransactions(DailyRecordID)
        WHERE TransactionType = N'Contribution';
END;
GO

IF NOT EXISTS
(
    SELECT 1
    FROM sys.indexes
    WHERE object_id = OBJECT_ID(N'dbo.VehicleReserveTransactions')
      AND name = N'IX_ReserveTransactions_Vehicle_Date'
)
BEGIN
    CREATE INDEX IX_ReserveTransactions_Vehicle_Date
        ON dbo.VehicleReserveTransactions(VehicleID, TransactionDate);
END;
GO

/* =========================================================
   13. DRIVER REFUNDS
   ========================================================= */

IF OBJECT_ID(N'dbo.DriverRefunds', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.DriverRefunds
    (
        RefundID INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_DriverRefunds PRIMARY KEY,
        DriverID INT NOT NULL,
        Amount DECIMAL(10,2) NOT NULL,
        RefundDateTime DATETIME2(7) NOT NULL,
        RefundMethod NVARCHAR(40) NULL,
        Notes NVARCHAR(500) NULL,
        CreatedAt DATETIME2(7) NOT NULL
            CONSTRAINT DF_DriverRefunds_CreatedAt DEFAULT SYSDATETIME(),

        CONSTRAINT FK_DriverRefunds_Drivers
            FOREIGN KEY (DriverID) REFERENCES dbo.Drivers(DriverID),

        CONSTRAINT CK_DriverRefunds_Amount
            CHECK (Amount > 0)
    );
END;
GO

/* =========================================================
   14. PROJECT INITIAL DATA
   Renault Logan 2013 and temporary Test Driver driver record.
   The values below are taken from the supplied project SQL.
   ========================================================= */

IF NOT EXISTS
(
    SELECT 1 FROM dbo.Vehicles
    WHERE ChassisNumber = 'TEST-CHASSIS-001'
)
BEGIN
    INSERT INTO dbo.Vehicles
    (
        Brand, Model, VehicleYear, ChassisNumber, EngineNumber,
        LicensePlate, LicenseExpiryDate, OwnershipType, OwnerID
    )
    VALUES
    (
        N'Renault', N'Logan', 2013, 'TEST-CHASSIS-001', 'TEST-ENGINE-001',
        N'TEST-001', '2027-02-20', 'Company-Owned', NULL
    );
END;
GO

IF NOT EXISTS
(
    SELECT 1 FROM dbo.Drivers
    WHERE LicenseNumber = 'TEST-DRIVER-001'
)
BEGIN
    INSERT INTO dbo.Drivers
    (
        FullName, MobileNumber, NationalID, Address,
        EmergencyContact, LicenseNumber, LicenseExpiryDate
    )
    VALUES
    (
        N'Test Driver', 'PENDING', NULL, NULL,
        NULL, 'TEST-DRIVER-001', NULL
    );
END;
GO

/* Use the existing vehicle and driver IDs; do not assume identity values. */
DECLARE @InitialVehicleID INT;
DECLARE @InitialDriverID INT;
DECLARE @InitialAssignmentID INT;

SELECT @InitialVehicleID = VehicleID
FROM dbo.Vehicles
WHERE ChassisNumber = 'TEST-CHASSIS-001';

SELECT @InitialDriverID = DriverID
FROM dbo.Drivers
WHERE LicenseNumber = 'TEST-DRIVER-001';

IF @InitialVehicleID IS NOT NULL AND @InitialDriverID IS NOT NULL
BEGIN
    IF NOT EXISTS
    (
        SELECT 1
        FROM dbo.DriverAssignments
        WHERE VehicleID = @InitialVehicleID
          AND DriverID = @InitialDriverID
          AND EndDateTime IS NULL
    )
    AND NOT EXISTS
    (
        SELECT 1
        FROM dbo.DriverAssignments
        WHERE VehicleID = @InitialVehicleID
          AND EndDateTime IS NULL
    )
    BEGIN
        INSERT INTO dbo.DriverAssignments
            (VehicleID, DriverID, StartDateTime, EndDateTime)
        VALUES
            (@InitialVehicleID, @InitialDriverID, '2026-09-29T00:00:00', NULL);
    END;

    SELECT TOP (1) @InitialAssignmentID = AssignmentID
    FROM dbo.DriverAssignments
    WHERE VehicleID = @InitialVehicleID
      AND DriverID = @InitialDriverID
      AND EndDateTime IS NULL
    ORDER BY StartDateTime DESC;

    IF @InitialAssignmentID IS NOT NULL
    BEGIN
        IF NOT EXISTS
        (
            SELECT 1
            FROM dbo.RentalAgreements
            WHERE AssignmentID = @InitialAssignmentID
              AND StartDate = '2026-09-29'
        )
        BEGIN
            INSERT INTO dbo.RentalAgreements
                (AssignmentID, DailyRent, WeeklyOffDay, StartDate, EndDate, Notes)
            VALUES
                (@InitialAssignmentID, 700.00, N'Not Fixed',
                 '2026-09-29', '2026-10-06',
                 N'Initial agreement - Test Driver - Renault Logan 2013');
        END;

        IF NOT EXISTS
        (
            SELECT 1
            FROM dbo.RentalAgreements
            WHERE AssignmentID = @InitialAssignmentID
              AND StartDate = '2026-10-07'
        )
        BEGIN
            INSERT INTO dbo.RentalAgreements
                (AssignmentID, DailyRent, WeeklyOffDay, StartDate, EndDate, Notes)
            VALUES
                (@InitialAssignmentID, 600.00, N'Not Fixed',
                 '2026-10-07', NULL,
                 N'New agreement effective 2026-10-07. Daily records determine actual charges.');
        END;
    END;
END;
GO

/* =========================================================
   15. MANUAL DRIVER BALANCE LEDGER
   Manual transactions are the single source of truth for the
   driver's manually maintained balance.
   ========================================================= */

IF OBJECT_ID(N'dbo.DriverManualTransactions', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.DriverManualTransactions
    (
        TransactionID INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_DriverManualTransactions PRIMARY KEY,
        DriverID INT NOT NULL,
        TransactionDate DATE NOT NULL,
        TransactionType NVARCHAR(30) NOT NULL,
        Amount DECIMAL(10,2) NOT NULL,
        Reason NVARCHAR(200) NOT NULL,
        Notes NVARCHAR(1000) NULL,
        SourceType NVARCHAR(30) NULL,
        SourceDailyRecordID INT NULL,
        CreatedAt DATETIME2 NOT NULL
            CONSTRAINT DF_DriverManualTransactions_CreatedAt
            DEFAULT SYSDATETIME(),

        CONSTRAINT FK_DriverManualTransactions_Drivers
            FOREIGN KEY (DriverID)
            REFERENCES dbo.Drivers(DriverID),

        CONSTRAINT FK_DriverManualTransactions_DailyRecord
            FOREIGN KEY (SourceDailyRecordID)
            REFERENCES dbo.VehicleDailyRecords(DailyRecordID),

        CONSTRAINT CK_DriverManualTransactions_Source
            CHECK
            (
                (SourceType IS NULL AND SourceDailyRecordID IS NULL)
                OR
                (SourceType = N'DailyRentShortfall' AND SourceDailyRecordID IS NOT NULL)
            ),

        CONSTRAINT CK_DriverManualTransactions_Type
            CHECK (TransactionType IN
                (N'DriverOwesCompany', N'CompanyOwesDriver')),

        CONSTRAINT CK_DriverManualTransactions_Amount
            CHECK (Amount > 0)
    );
END;
GO

/* =========================================================
   16. MANUAL DRIVER BALANCE VIEW
   Positive balance = driver owes company.
   Negative balance = company owes driver.
   ========================================================= */

CREATE OR ALTER VIEW dbo.vw_DriverManualBalances
AS
SELECT
    d.DriverID,
    d.FullName,
    COALESCE
    (
        SUM
        (
            CASE
                WHEN t.TransactionType = N'DriverOwesCompany'
                    THEN t.Amount
                WHEN t.TransactionType = N'CompanyOwesDriver'
                    THEN -t.Amount
                ELSE 0
            END
        ),
        0
    ) AS ManualBalance
FROM dbo.Drivers AS d
LEFT JOIN dbo.DriverManualTransactions AS t
    ON t.DriverID = d.DriverID
GROUP BY d.DriverID, d.FullName;
GO

/* =========================================================
   17. COMPLETION CHECKS
   ========================================================= */

PRINT 'CarrrDB_Test installation script completed.';

SELECT name AS TableName
FROM sys.tables
WHERE schema_id = SCHEMA_ID(N'dbo')
ORDER BY name;

SELECT
    V.VehicleID,
    V.Brand,
    V.Model,
    V.VehicleYear,
    V.ChassisNumber,
    D.DriverID,
    D.FullName AS DriverName,
    DA.AssignmentID,
    DA.StartDateTime,
    DA.EndDateTime
FROM dbo.Vehicles AS V
LEFT JOIN dbo.DriverAssignments AS DA
    ON DA.VehicleID = V.VehicleID
   AND DA.EndDateTime IS NULL
LEFT JOIN dbo.Drivers AS D
    ON D.DriverID = DA.DriverID
WHERE V.ChassisNumber = 'TEST-CHASSIS-001';

SELECT
    RA.AgreementID,
    RA.AssignmentID,
    RA.DailyRent,
    RA.WeeklyOffDay,
    RA.StartDate,
    RA.EndDate,
    RA.Notes
FROM dbo.RentalAgreements AS RA
INNER JOIN dbo.DriverAssignments AS DA
    ON DA.AssignmentID = RA.AssignmentID
INNER JOIN dbo.Vehicles AS V
    ON V.VehicleID = DA.VehicleID
WHERE V.ChassisNumber = 'TEST-CHASSIS-001'
ORDER BY RA.StartDate;

-- Legacy automatically-derived balance view is intentionally not queried here.
-- The maintained balance source is dbo.vw_DriverManualBalances.

-- Manual driver balances (positive = driver owes company).
SELECT *
FROM dbo.vw_DriverManualBalances
ORDER BY DriverID;
GO


/* Apply the current daily collection schema to this isolated test database. */
/*
    TEST DATABASE PATCH - Daily rent collection and automatic shortfall ledger
    Target: existing CarrrDB databases created from the previous baseline.
    Backup the database before running. Run in SSMS against CarrrDB.
    Existing daily records are initialized with AmountPaid = 0.
    This migration does not infer historical collections.
*/
USE CarrrDB_Test;
GO
SET XACT_ABORT ON;
GO

BEGIN TRANSACTION;
GO

IF COL_LENGTH(N'dbo.VehicleDailyRecords', N'AmountPaid') IS NULL
BEGIN
    ALTER TABLE dbo.VehicleDailyRecords
        ADD AmountPaid DECIMAL(10,2) NOT NULL
            CONSTRAINT DF_VehicleDailyRecords_AmountPaid DEFAULT (0) WITH VALUES;
END;
GO

IF NOT EXISTS
(
    SELECT 1 FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.VehicleDailyRecords')
      AND name = N'CK_VehicleDailyRecords_AmountPaid'
)
BEGIN
    ALTER TABLE dbo.VehicleDailyRecords
        ADD CONSTRAINT CK_VehicleDailyRecords_AmountPaid
        CHECK (AmountPaid >= 0 AND AmountPaid <= RentDue);
END;
GO

IF COL_LENGTH(N'dbo.DriverManualTransactions', N'SourceType') IS NULL
    ALTER TABLE dbo.DriverManualTransactions ADD SourceType NVARCHAR(30) NULL;
GO

IF COL_LENGTH(N'dbo.DriverManualTransactions', N'SourceDailyRecordID') IS NULL
    ALTER TABLE dbo.DriverManualTransactions ADD SourceDailyRecordID INT NULL;
GO

IF NOT EXISTS
(
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_DriverManualTransactions_DailyRecord'
      AND parent_object_id = OBJECT_ID(N'dbo.DriverManualTransactions')
)
BEGIN
    ALTER TABLE dbo.DriverManualTransactions
        ADD CONSTRAINT FK_DriverManualTransactions_DailyRecord
        FOREIGN KEY (SourceDailyRecordID)
        REFERENCES dbo.VehicleDailyRecords(DailyRecordID);
END;
GO

IF NOT EXISTS
(
    SELECT 1 FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.DriverManualTransactions')
      AND name = N'CK_DriverManualTransactions_Source'
)
BEGIN
    ALTER TABLE dbo.DriverManualTransactions
        ADD CONSTRAINT CK_DriverManualTransactions_Source
        CHECK
        (
            (SourceType IS NULL AND SourceDailyRecordID IS NULL)
            OR
            (SourceType = N'DailyRentShortfall' AND SourceDailyRecordID IS NOT NULL)
        );
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_RentalAgreements_ProtectDailyRecords
ON dbo.RentalAgreements
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (
        SELECT 1 FROM inserted i
        JOIN deleted d ON d.AgreementID=i.AgreementID
        JOIN dbo.VehicleDailyRecords r ON r.AgreementID=i.AgreementID
        WHERE i.AssignmentID<>d.AssignmentID
           OR r.RecordDate<i.StartDate
           OR (i.EndDate IS NOT NULL AND r.RecordDate>i.EndDate)
    )
        THROW 51003, 'Agreement update conflicts with existing daily records.', 1;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_DriverAssignments_ProtectDailyRecords
ON dbo.DriverAssignments
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (
        SELECT 1 FROM inserted i
        JOIN deleted d ON d.AssignmentID=i.AssignmentID
        JOIN dbo.RentalAgreements a ON a.AssignmentID=i.AssignmentID
        JOIN dbo.VehicleDailyRecords r ON r.AgreementID=a.AgreementID
        WHERE i.DriverID<>d.DriverID OR i.VehicleID<>d.VehicleID
           OR r.RecordDate<CONVERT(date,i.StartDateTime)
           OR (i.EndDateTime IS NOT NULL AND r.RecordDate>CONVERT(date,i.EndDateTime))
    )
        THROW 51004, 'Assignment update conflicts with existing daily records.', 1;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_VehicleDailyRecords_ReconcileRentShortfall
ON dbo.VehicleDailyRecords
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM inserted)
        RETURN;

    IF EXISTS
    (
        SELECT 1
        FROM inserted AS i
        LEFT JOIN dbo.RentalAgreements AS ra ON ra.AgreementID = i.AgreementID
        LEFT JOIN dbo.DriverAssignments AS da ON da.AssignmentID = ra.AssignmentID
        WHERE i.RentResponsibility = N'Driver'
          AND (i.AgreementID IS NULL OR da.DriverID IS NULL)
    )
    BEGIN
        THROW 51001, 'A driver-responsible daily record must reference a rental agreement with an assigned driver.', 1;
    END;

    -- Validate every supplied agreement against the vehicle and effective dates.
    IF EXISTS
    (
        SELECT 1
        FROM inserted AS i
        INNER JOIN dbo.RentalAgreements AS ra ON ra.AgreementID = i.AgreementID
        INNER JOIN dbo.DriverAssignments AS da ON da.AssignmentID = ra.AssignmentID
        WHERE da.VehicleID <> i.VehicleID
           OR i.RecordDate < ra.StartDate
           OR (ra.EndDate IS NOT NULL AND i.RecordDate > ra.EndDate)
           OR i.RecordDate < CONVERT(date, da.StartDateTime)
           OR (da.EndDateTime IS NOT NULL AND i.RecordDate > CONVERT(date, da.EndDateTime))
    )
        THROW 51002, 'Daily record vehicle or date does not match its agreement and assignment.', 1;

    DECLARE @Affected TABLE (DailyRecordID INT NOT NULL PRIMARY KEY);

    INSERT INTO @Affected (DailyRecordID)
    SELECT DailyRecordID FROM inserted
    UNION
    SELECT DailyRecordID FROM deleted;

    DECLARE @Pairs TABLE
    (
        DailyRecordID INT NOT NULL,
        DriverID INT NOT NULL,
        PRIMARY KEY (DailyRecordID, DriverID)
    );

    INSERT INTO @Pairs (DailyRecordID, DriverID)
    SELECT d.DailyRecordID, da.DriverID
    FROM deleted AS d
    INNER JOIN dbo.RentalAgreements AS ra ON ra.AgreementID = d.AgreementID
    INNER JOIN dbo.DriverAssignments AS da ON da.AssignmentID = ra.AssignmentID
    WHERE d.RentResponsibility = N'Driver'
    UNION
    SELECT i.DailyRecordID, da.DriverID
    FROM inserted AS i
    INNER JOIN dbo.RentalAgreements AS ra ON ra.AgreementID = i.AgreementID
    INNER JOIN dbo.DriverAssignments AS da ON da.AssignmentID = ra.AssignmentID
    WHERE i.RentResponsibility = N'Driver'
    UNION
    SELECT t.SourceDailyRecordID, t.DriverID
    FROM dbo.DriverManualTransactions AS t
    INNER JOIN @Affected AS a ON a.DailyRecordID = t.SourceDailyRecordID
    WHERE t.SourceType = N'DailyRentShortfall';

    ;WITH Desired AS
    (
        SELECT
            i.DailyRecordID,
            da.DriverID,
            CAST(CASE WHEN i.RentResponsibility = N'Driver'
                THEN i.RentDue - i.AmountPaid ELSE 0 END AS DECIMAL(10,2)) AS DesiredAmount,
            i.RecordDate
        FROM inserted AS i
        LEFT JOIN dbo.RentalAgreements AS ra ON ra.AgreementID = i.AgreementID
        LEFT JOIN dbo.DriverAssignments AS da ON da.AssignmentID = ra.AssignmentID
    ),
    CurrentLedger AS
    (
        SELECT
            t.SourceDailyRecordID AS DailyRecordID,
            t.DriverID,
            SUM(CASE WHEN t.TransactionType = N'DriverOwesCompany'
                THEN t.Amount ELSE -t.Amount END) AS CurrentAmount
        FROM dbo.DriverManualTransactions AS t
        INNER JOIN @Affected AS a ON a.DailyRecordID = t.SourceDailyRecordID
        WHERE t.SourceType = N'DailyRentShortfall'
        GROUP BY t.SourceDailyRecordID, t.DriverID
    ),
    Reconciliation AS
    (
        SELECT
            p.DailyRecordID,
            p.DriverID,
            COALESCE(d.DesiredAmount, 0) - COALESCE(c.CurrentAmount, 0) AS DeltaAmount,
            COALESCE(d.RecordDate, oldRecord.RecordDate) AS TransactionDate
        FROM @Pairs AS p
        LEFT JOIN Desired AS d
            ON d.DailyRecordID = p.DailyRecordID AND d.DriverID = p.DriverID
        LEFT JOIN CurrentLedger AS c
            ON c.DailyRecordID = p.DailyRecordID AND c.DriverID = p.DriverID
        LEFT JOIN deleted AS oldRecord ON oldRecord.DailyRecordID = p.DailyRecordID
    )
    INSERT INTO dbo.DriverManualTransactions
    (
        DriverID, TransactionDate, TransactionType, Amount,
        Reason, Notes, SourceType, SourceDailyRecordID
    )
    SELECT
        DriverID,
        TransactionDate,
        CASE WHEN DeltaAmount > 0 THEN N'DriverOwesCompany'
            ELSE N'CompanyOwesDriver' END,
        ABS(DeltaAmount),
        N'Automatic daily rent shortfall adjustment',
        N'Automatically reconciled from VehicleDailyRecords. Do not edit this source posting manually.',
        N'DailyRentShortfall',
        DailyRecordID
    FROM Reconciliation
    WHERE DeltaAmount <> 0;
END;
GO

COMMIT TRANSACTION;
GO

PRINT 'Migration 002 completed. Verify the test cases before application use.';

-- Migration 003: protect the driver ledger. Run in the intended Carrr database.
IF DB_NAME() NOT IN (N'CarrrDB', N'CarrrDB_Test')
    THROW 51010, 'Unexpected database.', 1;
GO
CREATE OR ALTER TRIGGER dbo.trg_DriverManualTransactions_ProtectLedger
ON dbo.DriverManualTransactions
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM deleted)
        THROW 51011, 'Ledger entries are immutable; use a correcting entry.', 1;
    IF EXISTS (SELECT 1 FROM inserted WHERE SourceType IS NOT NULL OR SourceDailyRecordID IS NOT NULL)
       AND TRIGGER_NESTLEVEL(OBJECT_ID(N'dbo.trg_VehicleDailyRecords_ReconcileRentShortfall'), 'AFTER', 'DML') = 0
        THROW 51012, 'Automatic ledger entries must originate from daily reconciliation.', 1;
END;
GO

-- Migration 004: expense amount integrity; no automatic driver debt.
IF DB_NAME() NOT IN (N'CarrrDB',N'CarrrDB_Test')
    THROW 51020, 'Unexpected database.', 1;
GO
CREATE OR ALTER TRIGGER dbo.trg_ExpensePayments_ValidateTotal
ON dbo.VehicleExpensePayments AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Lock decimal(10,2);
    SELECT @Lock=e.TotalAmount FROM dbo.VehicleExpenses e WITH (UPDLOCK,HOLDLOCK)
    JOIN (SELECT ExpenseID FROM inserted UNION SELECT ExpenseID FROM deleted) a ON a.ExpenseID=e.ExpenseID;
    IF EXISTS (
        SELECT 1 FROM dbo.VehicleExpenses e
        JOIN (SELECT ExpenseID FROM inserted UNION SELECT ExpenseID FROM deleted) a ON a.ExpenseID=e.ExpenseID
        WHERE (SELECT SUM(p.Amount) FROM dbo.VehicleExpensePayments p WHERE p.ExpenseID=e.ExpenseID)>e.TotalAmount
    ) THROW 51021, 'Expense payments exceed total expense.', 1;
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_ExpenseAllocations_ValidateTotal
ON dbo.VehicleExpenseAllocations AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Lock decimal(10,2);
    SELECT @Lock=e.TotalAmount FROM dbo.VehicleExpenses e WITH (UPDLOCK,HOLDLOCK)
    JOIN (SELECT ExpenseID FROM inserted UNION SELECT ExpenseID FROM deleted) a ON a.ExpenseID=e.ExpenseID;
    IF EXISTS (
        SELECT 1 FROM dbo.VehicleExpenses e
        JOIN (SELECT ExpenseID FROM inserted UNION SELECT ExpenseID FROM deleted) a ON a.ExpenseID=e.ExpenseID
        WHERE (SELECT SUM(p.Amount) FROM dbo.VehicleExpenseAllocations p WHERE p.ExpenseID=e.ExpenseID)>e.TotalAmount
    ) THROW 51022, 'Expense allocations exceed total expense.', 1;
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_VehicleExpenses_ProtectTotal
ON dbo.VehicleExpenses AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (
        SELECT 1 FROM inserted e
        WHERE (SELECT SUM(p.Amount) FROM dbo.VehicleExpensePayments p WHERE p.ExpenseID=e.ExpenseID)>e.TotalAmount
           OR (SELECT SUM(p.Amount) FROM dbo.VehicleExpenseAllocations p WHERE p.ExpenseID=e.ExpenseID)>e.TotalAmount
    ) THROW 51023, 'Expense total cannot be below recorded payments or allocations.', 1;
END;
GO

-- Migration 005: attendance and cash-basis reporting foundation.
IF DB_NAME() NOT IN (N'CarrrDB',N'CarrrDB_Test')
    THROW 51030, 'Unexpected database.', 1;
GO
SET XACT_ABORT ON;
BEGIN TRANSACTION;
ALTER TABLE dbo.VehicleDailyRecords DROP CONSTRAINT CK_VehicleDailyRecords_Status;
ALTER TABLE dbo.VehicleDailyRecords WITH CHECK ADD CONSTRAINT CK_VehicleDailyRecords_Status
CHECK (DayStatus IN (N'Working Day',N'Maintenance Day',N'Off Day',N'Absent'));
COMMIT;
GO
CREATE OR ALTER VIEW dbo.vw_DailyVehiclePerformance AS
SELECT r.DailyRecordID,r.VehicleID,a.DriverID,r.AgreementID,r.RecordDate,r.DayStatus,
r.RentResponsibility,r.RentDue,r.AmountPaid,
CASE WHEN r.RentResponsibility=N'Driver' THEN r.RentDue-r.AmountPaid ELSE 0 END AS DriverRentShortfall,
CASE WHEN r.DayStatus=N'Working Day' THEN 1 ELSE 0 END AS WorkedDay,
CASE WHEN r.DayStatus=N'Absent' THEN 1 ELSE 0 END AS AbsentDay,
CASE WHEN r.DayStatus=N'Off Day' THEN 1 ELSE 0 END AS OffDay,
CASE WHEN r.DayStatus=N'Maintenance Day' THEN 1 ELSE 0 END AS MaintenanceDay,
DATEADD(day,-((DATEDIFF(day,CONVERT(date,'19000106'),r.RecordDate)%7+7)%7),r.RecordDate) AS WeekStart,
DATEFROMPARTS(YEAR(r.RecordDate),MONTH(r.RecordDate),1) AS MonthStart
FROM dbo.VehicleDailyRecords r
LEFT JOIN dbo.RentalAgreements g ON g.AgreementID=r.AgreementID
LEFT JOIN dbo.DriverAssignments a ON a.AssignmentID=g.AssignmentID;
GO
CREATE OR ALTER VIEW dbo.vw_WeeklyDriverPerformance AS
SELECT DriverID,WeekStart,COUNT(*) AS RecordedVehicleDays,SUM(WorkedDay) AS WorkedVehicleDays,
SUM(AbsentDay) AS AbsentVehicleDays,SUM(OffDay) AS OffVehicleDays,SUM(MaintenanceDay) AS MaintenanceVehicleDays,
SUM(RentDue) AS RentDue,SUM(AmountPaid) AS AmountPaid,SUM(DriverRentShortfall) AS DriverRentShortfall
FROM dbo.vw_DailyVehiclePerformance WHERE DriverID IS NOT NULL GROUP BY DriverID,WeekStart;
GO
CREATE OR ALTER VIEW dbo.vw_MonthlyDriverPerformance AS
SELECT DriverID,MonthStart,COUNT(*) AS RecordedVehicleDays,SUM(WorkedDay) AS WorkedVehicleDays,
SUM(AbsentDay) AS AbsentVehicleDays,SUM(OffDay) AS OffVehicleDays,SUM(MaintenanceDay) AS MaintenanceVehicleDays,
SUM(RentDue) AS RentDue,SUM(AmountPaid) AS AmountPaid,SUM(DriverRentShortfall) AS DriverRentShortfall
FROM dbo.vw_DailyVehiclePerformance WHERE DriverID IS NOT NULL GROUP BY DriverID,MonthStart;
GO
CREATE OR ALTER VIEW dbo.vw_VehicleMaintenanceHistory AS
SELECT e.ExpenseID,e.VehicleID,e.ExpenseDate,e.Description,e.TotalAmount,
COALESCE(p.TotalPaid,0) AS TotalPaid,COALESCE(p.CompanyPaid,0) AS CompanyPaid,
e.TotalAmount-COALESCE(p.TotalPaid,0) AS UnpaidAmount
FROM dbo.VehicleExpenses e
OUTER APPLY (SELECT SUM(Amount) AS TotalPaid,SUM(CASE WHEN PaidByParty=N'Company' THEN Amount ELSE 0 END) AS CompanyPaid FROM dbo.VehicleExpensePayments WHERE ExpenseID=e.ExpenseID) p
WHERE e.ExpenseCategory=N'Maintenance';
GO
CREATE OR ALTER VIEW dbo.vw_MonthlyVehicleExpenses AS
SELECT e.VehicleID,DATEFROMPARTS(YEAR(p.PaymentDateTime),MONTH(p.PaymentDateTime),1) AS MonthStart,
SUM(p.Amount) AS TotalPaid,
SUM(CASE WHEN p.PaidByParty=N'Company' THEN p.Amount ELSE 0 END) AS CompanyPaid,
SUM(CASE WHEN e.ExpenseCategory=N'Maintenance' THEN p.Amount ELSE 0 END) AS MaintenancePaid,
SUM(CASE WHEN e.ExpenseCategory=N'Maintenance' AND p.PaidByParty=N'Company' THEN p.Amount ELSE 0 END) AS CompanyMaintenancePaid
FROM dbo.VehicleExpenses e JOIN dbo.VehicleExpensePayments p ON p.ExpenseID=e.ExpenseID
GROUP BY e.VehicleID,DATEFROMPARTS(YEAR(p.PaymentDateTime),MONTH(p.PaymentDateTime),1);
GO

GO
-- Migration 006: dashboard reporting. Apply after 005.
CREATE OR ALTER VIEW dbo.vw_MonthlyVehicleFinancials AS
WITH Rent AS (
 SELECT VehicleID,MonthStart,SUM(RentDue) RentDue,SUM(AmountPaid) AmountPaid,
 SUM(DriverRentShortfall) DriverRentShortfall
 FROM dbo.vw_DailyVehiclePerformance GROUP BY VehicleID,MonthStart
), KeysByMonth AS (
 SELECT VehicleID,MonthStart FROM Rent
 UNION SELECT VehicleID,MonthStart FROM dbo.vw_MonthlyVehicleExpenses
)
SELECT k.VehicleID,k.MonthStart,COALESCE(r.RentDue,0) RentDue,
 COALESCE(r.AmountPaid,0) AmountPaid,COALESCE(r.DriverRentShortfall,0) DriverRentShortfall,
 COALESCE(e.TotalPaid,0) TotalExpensePaid,COALESCE(e.CompanyPaid,0) CompanyExpensePaid,
 COALESCE(e.MaintenancePaid,0) MaintenancePaid,COALESCE(e.CompanyMaintenancePaid,0) CompanyMaintenancePaid,
 COALESCE(r.AmountPaid,0)-COALESCE(e.CompanyPaid,0) NetRentAfterCompanyExpenses,
 CAST(100.0* r.AmountPaid/NULLIF(r.RentDue,0) AS decimal(9,2)) CollectionRate
FROM KeysByMonth k LEFT JOIN Rent r ON r.VehicleID=k.VehicleID AND r.MonthStart=k.MonthStart
LEFT JOIN dbo.vw_MonthlyVehicleExpenses e ON e.VehicleID=k.VehicleID AND e.MonthStart=k.MonthStart;
GO
CREATE OR ALTER VIEW dbo.vw_FleetDashboard AS
SELECT MonthStart,SUM(RentDue) RentDue,SUM(AmountPaid) AmountPaid,
 SUM(DriverRentShortfall) DriverRentShortfall,SUM(CompanyExpensePaid) CompanyExpensePaid,
 SUM(MaintenancePaid) MaintenancePaid,SUM(CompanyMaintenancePaid) CompanyMaintenancePaid,
 SUM(NetRentAfterCompanyExpenses) NetRentAfterCompanyExpenses,
 CAST(100.0*SUM(AmountPaid)/NULLIF(SUM(RentDue),0) AS decimal(9,2)) CollectionRate
FROM dbo.vw_MonthlyVehicleFinancials GROUP BY MonthStart;
GO
-- Recorded-day KPIs only; missing days and schedule targets require calendar coverage.
CREATE OR ALTER VIEW dbo.vw_WeeklyDriverKPIs AS
SELECT *,CAST(100.0*AmountPaid/NULLIF(RentDue,0) AS decimal(9,2)) CollectionRate,
 CAST(100.0*WorkedVehicleDays/NULLIF(WorkedVehicleDays+AbsentVehicleDays,0) AS decimal(9,2)) RecordedAttendanceRate
FROM dbo.vw_WeeklyDriverPerformance;
GO
CREATE OR ALTER VIEW dbo.vw_MonthlyDriverKPIs AS
SELECT *,CAST(100.0*AmountPaid/NULLIF(RentDue,0) AS decimal(9,2)) CollectionRate,
 CAST(100.0*WorkedVehicleDays/NULLIF(WorkedVehicleDays+AbsentVehicleDays,0) AS decimal(9,2)) RecordedAttendanceRate
FROM dbo.vw_MonthlyDriverPerformance;
GO

GO
-- Migration 007: calendar coverage through an explicit reporting date.
-- Fixed off days follow the agreement; flexible weeks reserve one off day
-- per seven covered days (partial weeks provisionally count all covered days).
CREATE OR ALTER FUNCTION dbo.fn_DriverAttendance(@From date,@Through date)
RETURNS TABLE
AS RETURN
(
 WITH Days AS (
 SELECT DATEADD(day,CONVERT(int,value),@From) AS RecordDate
 FROM GENERATE_SERIES(0,CASE WHEN @Through>=@From THEN DATEDIFF(day,@From,@Through) ELSE -1 END,1)
 ), Coverage AS (
 SELECT a.DriverID,a.VehicleID,g.AgreementID,d.RecordDate,g.WeeklyOffDay,
 DATEADD(day,-((DATEDIFF(day,CONVERT(date,'19000106'),d.RecordDate)%7+7)%7),d.RecordDate) WeekStart,
 CASE ((DATEDIFF(day,CONVERT(date,'19000101'),d.RecordDate)%7+7)%7)
 WHEN 0 THEN N'Monday' WHEN 1 THEN N'Tuesday' WHEN 2 THEN N'Wednesday'
 WHEN 3 THEN N'Thursday' WHEN 4 THEN N'Friday' WHEN 5 THEN N'Saturday' ELSE N'Sunday' END DayName
 FROM Days d JOIN dbo.RentalAgreements g ON d.RecordDate>=g.StartDate AND (g.EndDate IS NULL OR d.RecordDate<=g.EndDate)
 JOIN dbo.DriverAssignments a ON a.AssignmentID=g.AssignmentID AND d.RecordDate>=CONVERT(date,a.StartDateTime)
 AND (a.EndDateTime IS NULL OR d.RecordDate<=CONVERT(date,a.EndDateTime))
 )
 SELECT c.DriverID,c.VehicleID,c.AgreementID,c.RecordDate,c.WeekStart,c.WeeklyOffDay,
 COALESCE(r.DayStatus,N'Not Recorded') DayStatus,
 CASE WHEN c.WeeklyOffDay=N'Not Fixed' THEN NULL WHEN c.WeeklyOffDay=c.DayName THEN 0 ELSE 1 END ScheduledWorkingDay,
 CASE WHEN r.DailyRecordID IS NULL THEN 1 ELSE 0 END MissingDay,
 CASE WHEN r.DayStatus=N'Working Day' THEN 1 ELSE 0 END WorkedDay
 FROM Coverage c LEFT JOIN dbo.VehicleDailyRecords r ON r.VehicleID=c.VehicleID AND r.AgreementID=c.AgreementID AND r.RecordDate=c.RecordDate
);
GO
CREATE OR ALTER FUNCTION dbo.fn_WeeklyAttendanceKPIs(@From date,@Through date)
RETURNS TABLE
AS RETURN
(
 WITH W AS (
 SELECT DriverID,VehicleID,WeekStart,COUNT(*) CoveredDays,SUM(WorkedDay) WorkedDays,SUM(MissingDay) NotRecordedDays,
 SUM(CASE WHEN DayStatus=N'Absent' THEN 1 ELSE 0 END) AbsentDays,
 SUM(CASE WHEN DayStatus=N'Off Day' THEN 1 ELSE 0 END) OffDays,
 SUM(CASE WHEN DayStatus=N'Maintenance Day' THEN 1 ELSE 0 END) MaintenanceDays,
 SUM(COALESCE(ScheduledWorkingDay,0)) FixedTarget,
 SUM(CASE WHEN ScheduledWorkingDay IS NULL THEN 1 ELSE 0 END) FlexibleDays
 FROM dbo.fn_DriverAttendance(@From,@Through) GROUP BY DriverID,VehicleID,WeekStart
 ), T AS (
 SELECT *,FixedTarget+FlexibleDays-(FlexibleDays/7) ExpectedWorkingDays FROM W
 )
 SELECT *,CAST(100.0*WorkedDays/NULLIF(ExpectedWorkingDays,0) AS decimal(9,2)) TargetCompletionRate FROM T
);
GO

PRINT 'Carrr V1 reporting setup completed; run release tests.';
GO

-- Migration 008: V1 daily-granularity overlap protection.
-- Existing overlaps must be resolved before installation.
IF EXISTS (SELECT 1 FROM dbo.DriverAssignments a JOIN dbo.DriverAssignments b ON a.VehicleID=b.VehicleID AND a.AssignmentID<b.AssignmentID WHERE CONVERT(date,a.StartDateTime)<=COALESCE(CONVERT(date,b.EndDateTime),'99991231') AND CONVERT(date,b.StartDateTime)<=COALESCE(CONVERT(date,a.EndDateTime),'99991231'))
 THROW 51040,'Existing vehicle assignment overlap.',1;
IF EXISTS (SELECT 1 FROM dbo.RentalAgreements a JOIN dbo.RentalAgreements b ON a.AssignmentID=b.AssignmentID AND a.AgreementID<b.AgreementID WHERE a.StartDate<=COALESCE(b.EndDate,'99991231') AND b.StartDate<=COALESCE(a.EndDate,'99991231'))
 THROW 51041,'Existing agreement overlap.',1;
GO
CREATE OR ALTER TRIGGER dbo.trg_DriverAssignments_NoOverlap ON dbo.DriverAssignments AFTER INSERT,UPDATE AS
BEGIN
 SET NOCOUNT ON;
 DECLARE @Lock int;
 SELECT @Lock=v.VehicleID FROM dbo.Vehicles v WITH(UPDLOCK,HOLDLOCK) JOIN (SELECT VehicleID FROM inserted UNION SELECT VehicleID FROM deleted) i ON i.VehicleID=v.VehicleID;
 IF EXISTS (SELECT 1 FROM inserted a JOIN dbo.DriverAssignments b WITH(UPDLOCK,HOLDLOCK) ON a.VehicleID=b.VehicleID AND a.AssignmentID<>b.AssignmentID WHERE CONVERT(date,a.StartDateTime)<=COALESCE(CONVERT(date,b.EndDateTime),'99991231') AND CONVERT(date,b.StartDateTime)<=COALESCE(CONVERT(date,a.EndDateTime),'99991231'))
 THROW 51040,'Vehicle assignment dates overlap.',1;
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_RentalAgreements_NoOverlap ON dbo.RentalAgreements AFTER INSERT,UPDATE AS
BEGIN
 SET NOCOUNT ON;
 DECLARE @Lock int;
 SELECT @Lock=a.AssignmentID FROM dbo.DriverAssignments a WITH(UPDLOCK,HOLDLOCK) JOIN (SELECT AssignmentID FROM inserted UNION SELECT AssignmentID FROM deleted) i ON i.AssignmentID=a.AssignmentID;
 IF EXISTS (SELECT 1 FROM inserted a JOIN dbo.RentalAgreements b WITH(UPDLOCK,HOLDLOCK) ON a.AssignmentID=b.AssignmentID AND a.AgreementID<>b.AgreementID WHERE a.StartDate<=COALESCE(b.EndDate,'99991231') AND b.StartDate<=COALESCE(a.EndDate,'99991231'))
 THROW 51041,'Rental agreement dates overlap.',1;
END;
GO

GO
-- Migration 009: least-privilege application role; no login or credentials.
IF DATABASE_PRINCIPAL_ID(N'CarrrAppRole') IS NULL CREATE ROLE CarrrAppRole AUTHORIZATION dbo;
GO
GRANT SELECT ON dbo.Vehicles TO CarrrAppRole;
GRANT SELECT ON dbo.Drivers TO CarrrAppRole;
GRANT SELECT ON dbo.DriverAssignments TO CarrrAppRole;
GRANT SELECT ON dbo.RentalAgreements TO CarrrAppRole;
GRANT SELECT,INSERT,UPDATE ON dbo.VehicleDailyRecords TO CarrrAppRole;
GRANT SELECT,INSERT,UPDATE ON dbo.VehicleExpenses TO CarrrAppRole;
GRANT SELECT,INSERT,UPDATE ON dbo.VehicleExpensePayments TO CarrrAppRole;
GRANT SELECT,INSERT,UPDATE ON dbo.VehicleExpenseAllocations TO CarrrAppRole;
GRANT SELECT,INSERT ON dbo.DriverManualTransactions TO CarrrAppRole;
DENY UPDATE,DELETE ON dbo.DriverManualTransactions TO CarrrAppRole;
DENY DELETE ON dbo.VehicleDailyRecords TO CarrrAppRole;
GRANT SELECT ON dbo.vw_DriverManualBalances TO CarrrAppRole;
GRANT SELECT ON dbo.vw_DailyVehiclePerformance TO CarrrAppRole;
GRANT SELECT ON dbo.vw_WeeklyDriverKPIs TO CarrrAppRole;
GRANT SELECT ON dbo.vw_MonthlyDriverKPIs TO CarrrAppRole;
GRANT SELECT ON dbo.vw_VehicleMaintenanceHistory TO CarrrAppRole;
GRANT SELECT ON dbo.vw_MonthlyVehicleExpenses TO CarrrAppRole;
GRANT SELECT ON dbo.vw_MonthlyVehicleFinancials TO CarrrAppRole;
GRANT SELECT ON dbo.vw_FleetDashboard TO CarrrAppRole;
GRANT SELECT ON dbo.fn_DriverAttendance TO CarrrAppRole;
GRANT SELECT ON dbo.fn_WeeklyAttendanceKPIs TO CarrrAppRole;
GO
-- Provision a dedicated database user separately; never grant db_owner.
-- Master data writes remain administrator-only until API workflows are designed.

PRINT 'Carrr V1 setup through migration 009 completed.';
GO

-- Migration 010: Revenue forecasting.
GO
CREATE OR ALTER FUNCTION dbo.fn_VehicleRevenueForecast
(
    @MonthStart date,
    @AsOfDate date
)
RETURNS TABLE
AS
RETURN
(
    WITH MonthBounds AS
    (
        SELECT
            DATEFROMPARTS(
                YEAR(@MonthStart),
                MONTH(@MonthStart),
                1
            ) AS MonthStart,

            EOMONTH(@MonthStart) AS MonthEnd
    ),
    CalendarBounds AS
    (
        SELECT *,
            DATEADD(day,
                -((DATEDIFF(day, '19000106',
                    MonthStart) % 7 + 7) % 7),
                MonthStart
            ) AS CalendarStart,

            DATEADD(day,
                6 - ((DATEDIFF(day, '19000106',
                    MonthEnd) % 7 + 7) % 7),
                MonthEnd
            ) AS CalendarEnd

        FROM MonthBounds
    ),
    Calendar AS
    (
        SELECT
            a.VehicleID,
            a.DriverID,
            a.AgreementID,
            a.RecordDate,
            a.WeekStart,
            a.ScheduledWorkingDay,
            g.DailyRent,
            r.DailyRecordID,
            r.DayStatus,
            r.RentDue,
            r.AmountPaid,
            r.RentResponsibility,
            b.MonthStart,
            b.MonthEnd

        FROM CalendarBounds b

        CROSS APPLY dbo.fn_DriverAttendance(
            b.CalendarStart,
            b.CalendarEnd
        ) a

        INNER JOIN dbo.RentalAgreements g
            ON g.AgreementID = a.AgreementID

        LEFT JOIN dbo.VehicleDailyRecords r
            ON r.VehicleID = a.VehicleID
            AND r.AgreementID = a.AgreementID
            AND r.RecordDate = a.RecordDate
    ),
    WeeklyRules AS
    (
        SELECT *,
            SUM(
                CASE WHEN ScheduledWorkingDay IS NULL
                     THEN 1 ELSE 0 END
            ) OVER (
                PARTITION BY VehicleID, DriverID, WeekStart
            ) AS FlexibleDays,

            SUM(
                CASE WHEN DayStatus = 'Off Day'
                       OR ScheduledWorkingDay = 0
                     THEN 1 ELSE 0 END
            ) OVER (
                PARTITION BY VehicleID, DriverID, WeekStart
            ) AS ExistingOffDays,

            MAX(
                CASE WHEN ScheduledWorkingDay IS NULL
                          AND DailyRecordID IS NULL
                     THEN RecordDate END
            ) OVER (
                PARTITION BY VehicleID, DriverID, WeekStart
            ) AS ProposedOffDate

        FROM Calendar
    ),
    Forecast AS
    (
        SELECT *,
            CASE
                WHEN DailyRecordID IS NOT NULL THEN
                    CASE
                        WHEN RentResponsibility = 'Company'
                            THEN AmountPaid
                        ELSE RentDue
                    END

                WHEN ScheduledWorkingDay = 0 THEN 0

                WHEN ScheduledWorkingDay IS NULL
                     AND FlexibleDays >= 7
                     AND ExistingOffDays = 0
                     AND RecordDate = ProposedOffDate
                    THEN 0

                ELSE DailyRent
            END AS ExpectedRevenue

        FROM WeeklyRules
        WHERE RecordDate BETWEEN MonthStart AND MonthEnd
    )
    SELECT
        v.VehicleID,
        CONCAT(v.Brand, ' ', v.Model) AS VehicleName,

        COALESCE(SUM(f.ExpectedRevenue), 0)
            AS ExpectedMonthlyRevenue,

        COALESCE(SUM(f.AmountPaid), 0)
            AS ActualCollectedRevenue,

        COALESCE(SUM(
            CASE
                WHEN f.RentResponsibility = 'Driver'
                    THEN f.RentDue - f.AmountPaid
                ELSE 0
            END
        ), 0) AS OutstandingRent,

        COALESCE(SUM(
            CASE
                WHEN f.RecordDate > @AsOfDate
                     AND f.DailyRecordID IS NULL
                    THEN f.ExpectedRevenue
                ELSE 0
            END
        ), 0) AS RemainingExpectedRevenue,

        COALESCE(SUM(
            CASE
                WHEN f.RecordDate <= @AsOfDate
                     AND f.DailyRecordID IS NULL
                    THEN f.ExpectedRevenue
                ELSE 0
            END
        ), 0) AS UnrecordedExpectedRevenue,

        SUM(
            CASE
                WHEN f.RecordDate <= @AsOfDate
                     AND f.DailyRecordID IS NULL
                    THEN 1
                ELSE 0
            END
        ) AS PendingDailyRecords

    FROM dbo.Vehicles v

    LEFT JOIN Forecast f
        ON f.VehicleID = v.VehicleID

    GROUP BY
        v.VehicleID,
        v.Brand,
        v.Model
);

GO

IF DATABASE_PRINCIPAL_ID(N'CarrrAppRole') IS NOT NULL
    GRANT SELECT ON dbo.fn_VehicleRevenueForecast TO CarrrAppRole;
GO

GO

-- Migration 013: Debt Settlement Integrity
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

BEGIN TRANSACTION;

IF COL_LENGTH(
    'dbo.DriverManualTransactions',
    'RequestID'
) IS NULL
BEGIN
    ALTER TABLE dbo.DriverManualTransactions
    ADD RequestID UNIQUEIDENTIFIER NULL;
END;

IF COL_LENGTH(
    'dbo.DriverManualTransactions',
    'OperationType'
) IS NULL
BEGIN
    ALTER TABLE dbo.DriverManualTransactions
    ADD OperationType NVARCHAR(30) NULL;
END;

IF COL_LENGTH(
    'dbo.DriverManualTransactions',
    'PaymentMethod'
) IS NULL
BEGIN
    ALTER TABLE dbo.DriverManualTransactions
    ADD PaymentMethod NVARCHAR(40) NULL;
END;

COMMIT TRANSACTION;
GO

BEGIN TRANSACTION;

IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE object_id =
        OBJECT_ID('dbo.DriverManualTransactions')
      AND name =
        'UX_DriverManualTransactions_RequestID'
)
BEGIN
    CREATE UNIQUE NONCLUSTERED INDEX
        UX_DriverManualTransactions_RequestID
    ON dbo.DriverManualTransactions (RequestID)
    WHERE RequestID IS NOT NULL;
END;

IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE object_id =
        OBJECT_ID('dbo.DriverManualTransactions')
      AND name =
        'IX_DriverManualTransactions_DriverID'
)
BEGIN
    CREATE NONCLUSTERED INDEX
        IX_DriverManualTransactions_DriverID
    ON dbo.DriverManualTransactions (DriverID)
    INCLUDE (TransactionType, Amount);
END;

IF NOT EXISTS (
    SELECT 1
    FROM sys.check_constraints
    WHERE parent_object_id =
        OBJECT_ID('dbo.DriverManualTransactions')
      AND name =
        'CK_DriverManualTransactions_OperationType'
)
BEGIN
    ALTER TABLE dbo.DriverManualTransactions
    WITH CHECK ADD CONSTRAINT
        CK_DriverManualTransactions_OperationType
    CHECK (
        (
            OperationType IS NULL
            AND RequestID IS NULL
            AND PaymentMethod IS NULL
        )
        OR
        (
            OperationType IS NOT NULL
            AND RequestID IS NOT NULL
            AND SourceType IS NULL
            AND SourceDailyRecordID IS NULL
            AND
            (
                (
                    OperationType = N'ManualAdjustment'
                    AND PaymentMethod IS NULL
                )
                OR
                (
                    OperationType = N'DriverSettlement'
                    AND TransactionType = N'CompanyOwesDriver'
                    AND PaymentMethod IS NOT NULL
                    AND PaymentMethod IN
                        (N'Cash', N'InstaPay', N'Wallet')
                )
                OR
                (
                    OperationType = N'CompanySettlement'
                    AND TransactionType = N'DriverOwesCompany'
                    AND PaymentMethod IS NOT NULL
                    AND PaymentMethod IN
                        (N'Cash', N'InstaPay', N'Wallet')
                )
            )
        )
    );
END;

COMMIT TRANSACTION;
GO

PRINT 'Migration 013 - Debt Settlement Integrity completed.';
GO

-- Migration 014: Reporting V2
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

-- Monthly cash flow from recorded operations.
-- Debt settlements are not new rental revenue.

-- Reporting V2: consistent financial report reads.
IF @@TRANCOUNT <> 0
    THROW 51503, 'Snapshot configuration requires no active transaction.', 1;

IF NOT EXISTS (
    SELECT 1
    FROM sys.databases
    WHERE database_id = DB_ID()
      AND snapshot_isolation_state = 1
)
BEGIN
    ALTER DATABASE CURRENT SET ALLOW_SNAPSHOT_ISOLATION ON;
END;

IF NOT EXISTS (
    SELECT 1
    FROM sys.databases
    WHERE database_id = DB_ID()
      AND snapshot_isolation_state = 1
)
    THROW 51504, 'Snapshot isolation configuration failed.', 1;

GO

CREATE OR ALTER VIEW dbo.vw_MonthlyFleetCashFlow
AS
WITH CashEvents AS
(
    SELECT
        DATEFROMPARTS(
            YEAR(RecordDate),
            MONTH(RecordDate),
            1
        ) AS MonthStart,
        CAST(AmountPaid AS decimal(28,2)) AS RentalCollections,
        CAST(0 AS decimal(28,2)) AS DebtCollections,
        CAST(0 AS decimal(28,2)) AS CompanyRefunds,
        CAST(0 AS decimal(28,2)) AS MaintenancePaid,
        CAST(0 AS decimal(28,2)) AS OtherExpensesPaid
    FROM dbo.VehicleDailyRecords

    UNION ALL

    SELECT
        DATEFROMPARTS(
            YEAR(TransactionDate),
            MONTH(TransactionDate),
            1
        ),
        0,
        CASE
            WHEN OperationType = N'DriverSettlement'
            THEN Amount ELSE 0
        END,
        CASE
            WHEN OperationType = N'CompanySettlement'
            THEN Amount ELSE 0
        END,
        0,
        0
    FROM dbo.DriverManualTransactions
    WHERE OperationType IN (
        N'DriverSettlement',
        N'CompanySettlement'
    )

    UNION ALL

    SELECT
        DATEFROMPARTS(
            YEAR(p.PaymentDateTime),
            MONTH(p.PaymentDateTime),
            1
        ),
        0,
        0,
        0,
        CASE
            WHEN e.ExpenseCategory IN (
                N'Maintenance',
                N'Oil Change',
                N'Spare Parts'
            )
            THEN p.Amount ELSE 0
        END,
        CASE
            WHEN e.ExpenseCategory NOT IN (
                N'Maintenance',
                N'Oil Change',
                N'Spare Parts'
            )
            THEN p.Amount ELSE 0
        END
    FROM dbo.VehicleExpensePayments p
    INNER JOIN dbo.VehicleExpenses e
        ON e.ExpenseID = p.ExpenseID
    WHERE p.PaidByParty = N'Company'
),
MonthlyTotals AS
(
    SELECT
        MonthStart,
        CAST(SUM(RentalCollections) AS decimal(28,2)) AS RentalCollections,
        CAST(SUM(DebtCollections) AS decimal(28,2)) AS DebtCollections,
        CAST(SUM(CompanyRefunds) AS decimal(28,2)) AS CompanyRefunds,
        CAST(SUM(MaintenancePaid) AS decimal(28,2)) AS MaintenancePaid,
        CAST(SUM(OtherExpensesPaid) AS decimal(28,2)) AS OtherExpensesPaid
    FROM CashEvents
    GROUP BY MonthStart
)
SELECT
    MonthStart,
    RentalCollections,
    DebtCollections,
    CompanyRefunds,
    MaintenancePaid,
    OtherExpensesPaid,
    CAST(
        MaintenancePaid + OtherExpensesPaid
        AS decimal(28,2)
    ) AS TotalCompanyExpenses,
    CAST(
        RentalCollections + DebtCollections
        AS decimal(28,2)
    ) AS TotalCashInflows,
    CAST(
        CompanyRefunds +
        MaintenancePaid +
        OtherExpensesPaid
        AS decimal(28,2)
    ) AS TotalCashOutflows,
    CAST(
        RentalCollections +
        DebtCollections -
        CompanyRefunds -
        MaintenancePaid -
        OtherExpensesPaid
        AS decimal(28,2)
    ) AS NetCashFlow
FROM MonthlyTotals;
GO

-- Monthly driver ledger activity.
-- Only explicit settlements represent cash movements.

CREATE OR ALTER VIEW dbo.vw_MonthlyDriverDebtActivity
AS
SELECT
    DriverID,
    DATEFROMPARTS(
        YEAR(TransactionDate),
        MONTH(TransactionDate),
        1
    ) AS MonthStart,

    SUM(
        CASE
            WHEN OperationType = N'DriverSettlement'
            THEN Amount ELSE 0
        END
    ) AS DebtCollections,

    SUM(
        CASE
            WHEN OperationType = N'CompanySettlement'
            THEN Amount ELSE 0
        END
    ) AS CompanyRefunds,

    SUM(
        CASE
            WHEN SourceType = N'DailyRentShortfall'
            THEN
                CASE
                    WHEN TransactionType = N'DriverOwesCompany'
                    THEN Amount ELSE -Amount
                END
            ELSE 0
        END
    ) AS AutomaticRentAdjustments,

    SUM(
        CASE
            WHEN SourceType IS NULL
             AND (
                 OperationType IS NULL
                 OR OperationType = N'ManualAdjustment'
             )
            THEN
                CASE
                    WHEN TransactionType = N'DriverOwesCompany'
                    THEN Amount ELSE -Amount
                END
            ELSE 0
        END
    ) AS ManualAdjustments,

    SUM(
        CASE
            WHEN TransactionType = N'DriverOwesCompany'
            THEN Amount ELSE -Amount
        END
    ) AS NetBalanceMovement,

    COUNT_BIG(*) AS TransactionCount

FROM dbo.DriverManualTransactions
GROUP BY
    DriverID,
    DATEFROMPARTS(
        YEAR(TransactionDate),
        MONTH(TransactionDate),
        1
    );
GO

-- Historical effective-date balances.
-- Positive: driver owes company.
-- Negative: company owes driver.

CREATE OR ALTER FUNCTION dbo.fn_DriverDebtBalanceAsOf
(
    @AsOfDate date
)
RETURNS TABLE
AS
RETURN
(
    SELECT
        d.DriverID,
        COALESCE(
            SUM(
                CASE
                    WHEN t.TransactionType = N'DriverOwesCompany'
                    THEN t.Amount
                    WHEN t.TransactionType = N'CompanyOwesDriver'
                    THEN -t.Amount
                    ELSE 0
                END
            ),
            0
        ) AS HistoricalBalance
    FROM dbo.Drivers d
    LEFT JOIN dbo.DriverManualTransactions t
        ON t.DriverID = d.DriverID
       AND t.TransactionDate <= @AsOfDate
    GROUP BY d.DriverID
);
GO

-- Read-only application permissions.

IF DATABASE_PRINCIPAL_ID(N'CarrrAppRole') IS NOT NULL
BEGIN
    GRANT SELECT ON dbo.vw_MonthlyFleetCashFlow
        TO CarrrAppRole;

    GRANT SELECT ON dbo.vw_MonthlyDriverDebtActivity
        TO CarrrAppRole;

    GRANT SELECT ON dbo.fn_DriverDebtBalanceAsOf
        TO CarrrAppRole;
END;
GO

PRINT 'Migration 014 - Reporting V2 completed.';
GO

-- Migration 015 - Expense request idempotency
-- Protect financial operations against duplicate submissions.
-- Existing expense records remain unchanged.

SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() <> N'CarrrDB_Test'
    THROW 51510, 'Unexpected database.', 1;

IF @@TRANCOUNT <> 0
    THROW 51511, 'Active transaction detected.', 1;

IF OBJECT_ID(N'dbo.VehicleExpenses', N'U') IS NULL
    THROW 51512, 'VehicleExpenses table missing.', 1;

IF COL_LENGTH(N'dbo.VehicleExpenses', N'ExpenseID') IS NULL
    THROW 51513, 'ExpenseID column missing.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    IF OBJECT_ID(N'dbo.ExpenseRequests') IS NOT NULL
       AND OBJECT_ID(N'dbo.ExpenseRequests', N'U') IS NULL
        THROW 51514, 'ExpenseRequests exists with an unexpected object type.', 1;

    IF OBJECT_ID(N'dbo.ExpenseRequests', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.ExpenseRequests
        (
            RequestID UNIQUEIDENTIFIER NOT NULL,

            OperationType NVARCHAR(30) NOT NULL,

            ExpenseID INT NOT NULL,

            RequestHash BINARY(32) NOT NULL,

            CreatedAtUtc DATETIME2(3) NOT NULL
                CONSTRAINT DF_ExpenseRequests_CreatedAtUtc
                DEFAULT SYSUTCDATETIME(),

            CONSTRAINT PK_ExpenseRequests
                PRIMARY KEY CLUSTERED (RequestID),

            CONSTRAINT FK_ExpenseRequests_VehicleExpenses
                FOREIGN KEY (ExpenseID)
                REFERENCES dbo.VehicleExpenses (ExpenseID),

            CONSTRAINT CK_ExpenseRequests_OperationType
                CHECK
                (
                    OperationType IN
                    (
                        N'CreateExpense',
                        N'UpdateExpense',
                        N'AddPayment',
                        N'AddAllocation'
                    )
                ),

            CONSTRAINT CK_ExpenseRequests_RequestID
                CHECK
                (
                    RequestID <>
                    '00000000-0000-0000-0000-000000000000'
                )
        );

        CREATE NONCLUSTERED INDEX IX_ExpenseRequests_ExpenseID
            ON dbo.ExpenseRequests (ExpenseID, CreatedAtUtc);
    END;

    -- Validate both new and existing installations.
    DECLARE @ExpenseRequestsObjectId INT =
        OBJECT_ID(N'dbo.ExpenseRequests', N'U');

    IF @ExpenseRequestsObjectId IS NULL
        THROW 51515, 'ExpenseRequests table missing.', 1;

    IF (
        SELECT COUNT(*)
        FROM sys.columns
        WHERE object_id = @ExpenseRequestsObjectId
    ) <> 5
        THROW 51516, 'Unexpected ExpenseRequests column count.', 1;

    IF EXISTS
    (
        SELECT 1
        FROM
        (
            VALUES
                (N'RequestID', N'uniqueidentifier', 16),
                (N'OperationType', N'nvarchar', 60),
                (N'ExpenseID', N'int', 4),
                (N'RequestHash', N'binary', 32),
                (N'CreatedAtUtc', N'datetime2', 7)
        ) AS expected(ColumnName, TypeName, MaxLength)
        LEFT JOIN sys.columns AS c
            ON c.object_id = @ExpenseRequestsObjectId
           AND c.name = expected.ColumnName
        WHERE c.column_id IS NULL
           OR TYPE_NAME(c.user_type_id) <> expected.TypeName
           OR c.max_length <> expected.MaxLength
           OR c.is_nullable <> 0
           OR c.is_computed <> 0
           OR c.is_identity <> 0
           OR (c.name = N'CreatedAtUtc' AND c.scale <> 3)
    )
        THROW 51517, 'ExpenseRequests column structure mismatch.', 1;

    IF NOT EXISTS
    (
        SELECT 1
        FROM sys.indexes AS i
        INNER JOIN sys.index_columns AS ic
            ON ic.object_id = i.object_id
           AND ic.index_id = i.index_id
        INNER JOIN sys.columns AS c
            ON c.object_id = ic.object_id
           AND c.column_id = ic.column_id
        WHERE i.object_id = @ExpenseRequestsObjectId
          AND i.name = N'PK_ExpenseRequests'
          AND i.is_primary_key = 1
          AND i.is_unique = 1
          AND i.is_disabled = 0
          AND i.ignore_dup_key = 0
          AND i.type = 1
          AND ic.key_ordinal = 1
          AND c.name = N'RequestID'
          AND NOT EXISTS
          (
              SELECT 1
              FROM sys.index_columns AS otherKey
              WHERE otherKey.object_id = i.object_id
                AND otherKey.index_id = i.index_id
                AND otherKey.key_ordinal > 1
          )
    )
        THROW 51518, 'ExpenseRequests primary key mismatch.', 1;

    IF NOT EXISTS
    (
        SELECT 1
        FROM sys.foreign_keys AS fk
        INNER JOIN sys.foreign_key_columns AS fkc
            ON fkc.constraint_object_id = fk.object_id
        WHERE fk.parent_object_id = @ExpenseRequestsObjectId
          AND fk.referenced_object_id =
              OBJECT_ID(N'dbo.VehicleExpenses', N'U')
          AND fk.name = N'FK_ExpenseRequests_VehicleExpenses'
          AND fk.is_disabled = 0
          AND fk.is_not_trusted = 0
          AND fk.delete_referential_action = 0
          AND fk.update_referential_action = 0
          AND COL_NAME(
              fkc.parent_object_id,
              fkc.parent_column_id
          ) = N'ExpenseID'
          AND COL_NAME(
              fkc.referenced_object_id,
              fkc.referenced_column_id
          ) = N'ExpenseID'
    )
        THROW 51519, 'ExpenseRequests foreign key mismatch.', 1;

    IF (
        SELECT COUNT(*)
        FROM sys.check_constraints
        WHERE parent_object_id = @ExpenseRequestsObjectId
          AND name IN
          (
              N'CK_ExpenseRequests_OperationType',
              N'CK_ExpenseRequests_RequestID'
          )
          AND is_disabled = 0
          AND is_not_trusted = 0
    ) <> 2
        THROW 51550, 'ExpenseRequests check constraints missing or disabled.', 1;

    IF NOT EXISTS
    (
        SELECT 1
        FROM sys.default_constraints AS dc
        WHERE dc.parent_object_id = @ExpenseRequestsObjectId
          AND dc.name = N'DF_ExpenseRequests_CreatedAtUtc'
          AND COL_NAME(
              dc.parent_object_id,
              dc.parent_column_id
          ) = N'CreatedAtUtc'
          AND LOWER(dc.definition) LIKE N'%sysutcdatetime%'
    )
        THROW 51551, 'ExpenseRequests UTC default mismatch.', 1;

    IF NOT EXISTS
    (
        SELECT 1
        FROM sys.indexes AS i
        WHERE i.object_id = @ExpenseRequestsObjectId
          AND i.name = N'IX_ExpenseRequests_ExpenseID'
          AND i.is_disabled = 0
          AND i.type = 2
          AND i.is_unique = 0
          AND i.has_filter = 0
          AND INDEX_COL(
              N'dbo.ExpenseRequests', i.index_id, 1
          ) = N'ExpenseID'
          AND INDEX_COL(
              N'dbo.ExpenseRequests', i.index_id, 2
          ) = N'CreatedAtUtc'
          AND INDEX_COL(
              N'dbo.ExpenseRequests', i.index_id, 3
          ) IS NULL
    )
        THROW 51552, 'ExpenseRequests lookup index mismatch.', 1;

    PRINT 'ExpenseRequests schema validation passed.';

    IF DATABASE_PRINCIPAL_ID(N'CarrrAppRole') IS NOT NULL
    BEGIN
        GRANT SELECT, INSERT
            ON dbo.ExpenseRequests TO CarrrAppRole;

        DENY UPDATE, DELETE
            ON dbo.ExpenseRequests TO CarrrAppRole;
    END;

    IF OBJECT_ID(N'dbo.ExpenseRequests', N'U') IS NULL
        THROW 51515, 'ExpenseRequests creation failed.', 1;

    COMMIT TRANSACTION;

    PRINT 'Migration 015 - Expense request idempotency completed.';

END TRY
BEGIN CATCH

    IF XACT_STATE() <> 0
        ROLLBACK TRANSACTION;

    THROW;

END CATCH;
GO
