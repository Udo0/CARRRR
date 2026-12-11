/*
    Carrr migration: allow one external owner to manage multiple vehicles.

    Existing data is preserved. The OwnerID foreign key remains in place;
    only the UNIQUE restriction is removed. A normal index is retained
    to support owner-to-vehicle lookups.

    Run against the existing CarrrDB database during a maintenance window.
*/

USE CarrrDB;
GO

SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

BEGIN TRY
    BEGIN TRANSACTION;

    IF OBJECT_ID(N'dbo.Vehicles', N'U') IS NULL
        THROW 51001, 'dbo.Vehicles does not exist. Apply the base schema first.', 1;

    IF EXISTS
    (
        SELECT 1
        FROM sys.indexes
        WHERE object_id = OBJECT_ID(N'dbo.Vehicles')
          AND name = N'UX_Vehicles_OwnerID'
    )
    BEGIN
        DROP INDEX UX_Vehicles_OwnerID ON dbo.Vehicles;
    END;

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

    COMMIT TRANSACTION;
    PRINT 'Migration completed: an owner can now be linked to multiple managed vehicles.';
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0
        ROLLBACK TRANSACTION;

    THROW;
END CATCH;
GO

/* Verification: this query should return no UX_Vehicles_OwnerID row. */
SELECT
    name AS IndexName,
    is_unique AS IsUnique,
    type_desc AS IndexType
FROM sys.indexes
WHERE object_id = OBJECT_ID(N'dbo.Vehicles')
  AND name IN (N'UX_Vehicles_OwnerID', N'IX_Vehicles_OwnerID');

/* Verification: managed vehicles grouped by owner.
   Owners with more than one vehicle are now valid. */
SELECT
    v.OwnerID,
    o.FullName AS OwnerName,
    COUNT(*) AS ManagedVehicleCount
FROM dbo.Vehicles AS v
INNER JOIN dbo.Owners AS o
    ON o.OwnerID = v.OwnerID
WHERE v.OwnershipType = 'Managed'
GROUP BY v.OwnerID, o.FullName
ORDER BY ManagedVehicleCount DESC, o.FullName;
