USE CarrrDB;
GO

SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;

    -- تأكد أن تعديل جدول الأيام السابق تم بنجاح
    IF COL_LENGTH('dbo.VehicleDailyRecords', 'RentDue') IS NULL
       OR COL_LENGTH('dbo.VehicleDailyRecords', 'RentResponsibility') IS NULL
    BEGIN
        THROW 52001,
        'Daily records migration is not complete. Check the previous step first.',
        1;
    END;

    --------------------------------------------------
    -- 1. Main expenses table
    --------------------------------------------------

    IF OBJECT_ID('dbo.VehicleExpenses', 'U') IS NULL
    BEGIN
        CREATE TABLE dbo.VehicleExpenses
        (
            ExpenseID INT IDENTITY(1,1) PRIMARY KEY,
            VehicleID INT NOT NULL,
            ExpenseDate DATE NOT NULL,
            ExpenseCategory NVARCHAR(50) NOT NULL,
            Description NVARCHAR(500) NULL,
            TotalAmount DECIMAL(10,2) NOT NULL,
            Notes NVARCHAR(500) NULL,

            CreatedAt DATETIME2(7) NOT NULL
                CONSTRAINT DF_VehicleExpenses_CreatedAt
                DEFAULT SYSDATETIME(),

            CONSTRAINT FK_VehicleExpenses_Vehicles
                FOREIGN KEY (VehicleID)
                REFERENCES dbo.Vehicles(VehicleID),

            CONSTRAINT CK_VehicleExpenses_TotalAmount
                CHECK (TotalAmount > 0)
        );
    END;

    --------------------------------------------------
    -- 2. Who actually paid the expense?
    --------------------------------------------------

    IF OBJECT_ID('dbo.VehicleExpensePayments', 'U') IS NULL
    BEGIN
        CREATE TABLE dbo.VehicleExpensePayments
        (
            ExpensePaymentID INT IDENTITY(1,1) PRIMARY KEY,
            ExpenseID INT NOT NULL,
            PaymentDateTime DATETIME2(7) NOT NULL,
            PaidByParty NVARCHAR(20) NOT NULL,
            PaidByDriverID INT NULL,
            PaidByOwnerID INT NULL,
            Amount DECIMAL(10,2) NOT NULL,
            PaymentMethod NVARCHAR(40) NULL,
            Notes NVARCHAR(500) NULL,

            CreatedAt DATETIME2(7) NOT NULL
                CONSTRAINT DF_VehicleExpensePayments_CreatedAt
                DEFAULT SYSDATETIME(),

            CONSTRAINT FK_ExpensePayments_Expenses
                FOREIGN KEY (ExpenseID)
                REFERENCES dbo.VehicleExpenses(ExpenseID),

            CONSTRAINT FK_ExpensePayments_Drivers
                FOREIGN KEY (PaidByDriverID)
                REFERENCES dbo.Drivers(DriverID),

            CONSTRAINT FK_ExpensePayments_Owners
                FOREIGN KEY (PaidByOwnerID)
                REFERENCES dbo.Owners(OwnerID),

            CONSTRAINT CK_ExpensePayments_Amount
                CHECK (Amount > 0),

            CONSTRAINT CK_ExpensePayments_Payer
                CHECK
                (
                    (PaidByParty = N'Company'
                        AND PaidByDriverID IS NULL
                        AND PaidByOwnerID IS NULL)

                    OR

                    (PaidByParty = N'Driver'
                        AND PaidByDriverID IS NOT NULL
                        AND PaidByOwnerID IS NULL)

                    OR

                    (PaidByParty = N'Vehicle Owner'
                        AND PaidByDriverID IS NULL
                        AND PaidByOwnerID IS NOT NULL)

                    OR

                    (PaidByParty = N'Unknown'
                        AND PaidByDriverID IS NULL
                        AND PaidByOwnerID IS NULL)
                )
        );
    END;

    --------------------------------------------------
    -- 3. Who is financially responsible?
    --------------------------------------------------

    IF OBJECT_ID('dbo.VehicleExpenseAllocations', 'U') IS NULL
    BEGIN
        CREATE TABLE dbo.VehicleExpenseAllocations
        (
            ExpenseAllocationID INT IDENTITY(1,1) PRIMARY KEY,
            ExpenseID INT NOT NULL,
            ResponsibleParty NVARCHAR(20) NOT NULL,
            ResponsibleDriverID INT NULL,
            ResponsibleOwnerID INT NULL,
            Amount DECIMAL(10,2) NOT NULL,
            Notes NVARCHAR(500) NULL,

            CreatedAt DATETIME2(7) NOT NULL
                CONSTRAINT DF_VehicleExpenseAllocations_CreatedAt
                DEFAULT SYSDATETIME(),

            CONSTRAINT FK_ExpenseAllocations_Expenses
                FOREIGN KEY (ExpenseID)
                REFERENCES dbo.VehicleExpenses(ExpenseID),

            CONSTRAINT FK_ExpenseAllocations_Drivers
                FOREIGN KEY (ResponsibleDriverID)
                REFERENCES dbo.Drivers(DriverID),

            CONSTRAINT FK_ExpenseAllocations_Owners
                FOREIGN KEY (ResponsibleOwnerID)
                REFERENCES dbo.Owners(OwnerID),

            CONSTRAINT CK_ExpenseAllocations_Amount
                CHECK (Amount > 0),

            CONSTRAINT CK_ExpenseAllocations_ResponsibleParty
                CHECK
                (
                    (ResponsibleParty = N'Company'
                        AND ResponsibleDriverID IS NULL
                        AND ResponsibleOwnerID IS NULL)

                    OR

                    (ResponsibleParty = N'Driver'
                        AND ResponsibleDriverID IS NOT NULL
                        AND ResponsibleOwnerID IS NULL)

                    OR

                    (ResponsibleParty = N'Vehicle Owner'
                        AND ResponsibleDriverID IS NULL
                        AND ResponsibleOwnerID IS NOT NULL)

                    OR

                    (ResponsibleParty = N'Unknown'
                        AND ResponsibleDriverID IS NULL
                        AND ResponsibleOwnerID IS NULL)
                )
        );
    END;

    COMMIT TRANSACTION;

    PRINT 'Expense tables created successfully.';

    SELECT name AS CreatedTable
    FROM sys.tables
    WHERE name IN
    (
        'VehicleExpenses',
        'VehicleExpensePayments',
        'VehicleExpenseAllocations'
    )
    ORDER BY name;

END TRY
BEGIN CATCH

    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;

    THROW;

END CATCH;