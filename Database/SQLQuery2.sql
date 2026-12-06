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