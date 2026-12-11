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
