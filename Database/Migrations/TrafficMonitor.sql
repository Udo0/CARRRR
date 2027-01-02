-- Run in the selected Carrr database. No USE, seed data or financial writes.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
IF OBJECT_ID('dbo.Vehicles','U') IS NULL THROW 51000, 'Vehicles required', 1;

IF OBJECT_ID('dbo.VehicleFineChecks','U') IS NULL
BEGIN
    CREATE TABLE dbo.VehicleFineChecks (
        CheckId bigint IDENTITY PRIMARY KEY,
        VehicleId int NOT NULL REFERENCES dbo.Vehicles(VehicleID),
        Plate nvarchar(30) NOT NULL,
        RegisteredOwnerId int NULL,
        CheckedAt datetimeoffset(7) NOT NULL DEFAULT SYSDATETIMEOFFSET(),
        ObservedAt datetimeoffset(7) NULL,
        FineCount int NULL,
        Total bigint NULL,
        Settlement bigint NULL,
        Actor nvarchar(128) NOT NULL,
        CONSTRAINT CK_TrafficReading CHECK (
            (ObservedAt IS NULL AND FineCount IS NULL AND Total IS NULL AND Settlement IS NULL)
            OR (ObservedAt IS NOT NULL AND FineCount IS NOT NULL AND FineCount >= 0
                AND Total IS NOT NULL AND Total >= 0 AND Settlement IS NOT NULL AND Settlement >= 0))
    );
    CREATE INDEX IX_TrafficLatest ON dbo.VehicleFineChecks(VehicleId, CheckId DESC)
        INCLUDE (ObservedAt, FineCount, Total, Settlement, Plate, RegisteredOwnerId);
END;

IF OBJECT_ID('dbo.VehicleFineAlerts','U') IS NULL
BEGIN
    CREATE TABLE dbo.VehicleFineAlerts (
        CheckId bigint PRIMARY KEY REFERENCES dbo.VehicleFineChecks(CheckId),
        PreviousCheckId bigint NOT NULL REFERENCES dbo.VehicleFineChecks(CheckId),
        ResolvedAt datetimeoffset(7) NULL,
        ResolvedBy nvarchar(128) NULL,
        Notes nvarchar(500) NULL,
        CONSTRAINT CK_TrafficReview CHECK (
            (ResolvedAt IS NULL AND ResolvedBy IS NULL AND Notes IS NULL)
            OR (ResolvedAt IS NOT NULL AND ResolvedBy IS NOT NULL AND Notes IS NOT NULL AND LEN(Notes)>0))
    );
    CREATE INDEX IX_TrafficPending ON dbo.VehicleFineAlerts(ResolvedAt, CheckId);
END;

IF DATABASE_PRINCIPAL_ID('CarrrAppRole') IS NOT NULL
BEGIN
    GRANT SELECT, INSERT ON dbo.VehicleFineChecks TO CarrrAppRole;
    GRANT SELECT, INSERT ON dbo.VehicleFineAlerts TO CarrrAppRole;
    GRANT UPDATE (ResolvedAt, ResolvedBy, Notes) ON dbo.VehicleFineAlerts TO CarrrAppRole;
END;
COMMIT;
