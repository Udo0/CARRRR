SET XACT_ABORT ON;
GO

BEGIN TRANSACTION;

IF OBJECT_ID(N'dbo.Drivers', N'U') IS NULL
    THROW 50001, 'Drivers table does not exist.', 1;

IF COL_LENGTH('dbo.Drivers', 'IsArchived') IS NULL
BEGIN
    ALTER TABLE dbo.Drivers
        ADD IsArchived BIT NOT NULL
        CONSTRAINT DF_Drivers_IsArchived DEFAULT (0)
        WITH VALUES;
END;

IF COL_LENGTH('dbo.Drivers', 'ArchivedAt') IS NULL
BEGIN
    ALTER TABLE dbo.Drivers
        ADD ArchivedAt DATETIME2 NULL;
END;

COMMIT TRANSACTION;
GO