USE CarrrDB;
GO

SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION; 

    -- حماية: لا نغيّر الهيكل لو فيه بيانات موجودة
    IF EXISTS (SELECT 1 FROM dbo.VehicleDailyRecords)
        THROW 51001, 'VehicleDailyRecords is not empty. No changes made.', 1;

    IF EXISTS (SELECT 1 FROM dbo.DriverPayments)
        THROW 51002, 'DriverPayments is not empty. No changes made.', 1;

    -- 1. Rename EarnedRent to RentDue
    IF COL_LENGTH('dbo.VehicleDailyRecords', 'EarnedRent') IS NOT NULL
       AND COL_LENGTH('dbo.VehicleDailyRecords', 'RentDue') IS NULL
    BEGIN
        EXEC sys.sp_rename
            'dbo.VehicleDailyRecords.EarnedRent',
            'RentDue',
            'COLUMN';
    END
    ELSE IF COL_LENGTH('dbo.VehicleDailyRecords', 'RentDue') IS NULL
    BEGIN
        THROW 51003, 'Could not find EarnedRent or RentDue column.', 1;
    END;

    -- 2. Add responsibility for the daily rent
    IF COL_LENGTH('dbo.VehicleDailyRecords', 'RentResponsibility') IS NULL
    BEGIN
        ALTER TABLE dbo.VehicleDailyRecords
        ADD RentResponsibility NVARCHAR(20) NOT NULL
            CONSTRAINT DF_VehicleDailyRecords_RentResponsibility
            DEFAULT N'Driver';

        ALTER TABLE dbo.VehicleDailyRecords
        ADD CONSTRAINT CK_VehicleDailyRecords_RentResponsibility
        CHECK (RentResponsibility IN (N'Driver', N'Company'));
    END;

    -- 3. Rename payment date column
    IF COL_LENGTH('dbo.DriverPayments', 'PaymentDateTime') IS NOT NULL
       AND COL_LENGTH('dbo.DriverPayments', 'PaymentDate') IS NULL
    BEGIN
        EXEC sys.sp_rename
            'dbo.DriverPayments.PaymentDateTime',
            'PaymentDate',
            'COLUMN';
    END;

    -- 4. Store the payment date without inventing an unknown time
    IF COL_LENGTH('dbo.DriverPayments', 'PaymentDate') IS NOT NULL
    BEGIN
        ALTER TABLE dbo.DriverPayments
        ALTER COLUMN PaymentDate DATE NOT NULL;
    END
    ELSE
    BEGIN
        THROW 51004, 'Could not find the payment date column.', 1;
    END;

    -- 5. Historical payment method may be unknown
    ALTER TABLE dbo.DriverPayments
    ALTER COLUMN PaymentMethod NVARCHAR(40) NULL;

    COMMIT TRANSACTION;

    PRINT 'Database structure updated successfully.';

    -- Display the updated columns
    SELECT
        TABLE_NAME,
        COLUMN_NAME,
        DATA_TYPE,
        IS_NULLABLE
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_NAME IN (
        'VehicleDailyRecords',
        'DriverPayments'
    )
    ORDER BY TABLE_NAME, ORDINAL_POSITION;

END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;

    THROW;
END CATCH;