-- Migration 015 - Expense request idempotency
-- Protect financial operations against duplicate submissions.
-- Existing expense records remain unchanged.

SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() NOT IN (N'CarrrDB', N'CarrrDB_Test')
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
