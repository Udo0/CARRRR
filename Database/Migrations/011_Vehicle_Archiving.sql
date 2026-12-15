SET XACT_ABORT ON;
GO

BEGIN TRANSACTION;

IF OBJECT_ID(N'dbo.Vehicles', N'U') IS NULL
    THROW 50001, 'Vehicles table does not exist.', 1;

IF COL_LENGTH('dbo.Vehicles', 'IsArchived') IS NULL
BEGIN
    ALTER TABLE dbo.Vehicles
        ADD IsArchived BIT NOT NULL
        CONSTRAINT DF_Vehicles_IsArchived DEFAULT (0)
        WITH VALUES;
END;

IF COL_LENGTH('dbo.Vehicles', 'ArchivedAt') IS NULL
BEGIN
    ALTER TABLE dbo.Vehicles
        ADD ArchivedAt DATETIME2 NULL;
END;

COMMIT TRANSACTION;
GO