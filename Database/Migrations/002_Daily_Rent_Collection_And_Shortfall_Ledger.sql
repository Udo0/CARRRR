/*
    Migration 002 - Daily rent collection and automatic shortfall ledger
    Target: existing CarrrDB databases created from the previous baseline.
    Backup the database before running. Run in SSMS against CarrrDB.
    Existing daily records are initialized with AmountPaid = 0.
    This migration does not infer historical collections.
*/
USE CarrrDB;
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
