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