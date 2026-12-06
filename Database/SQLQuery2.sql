USE CarrrDB;
GO

SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;

    -- حماية البيانات: إلغاء العملية لو فيه سجلات بالفعل
    IF EXISTS (SELECT 1 FROM dbo.VehicleDailyRecords)
        THROW 51001, 'Daily records exist. Migration cancelled.', 1;

    -- 1. إزالة القيد القديم المرتبط بـ EarnedRent
    IF EXISTS (
        SELECT 1
        FROM sys.check_constraints
        WHERE parent_object_id = OBJECT_ID('dbo.VehicleDailyRecords')
          AND name = 'CK_VehicleDailyRecords_Rent'
    )
    BEGIN
        ALTER TABLE dbo.VehicleDailyRecords
        DROP CONSTRAINT CK_VehicleDailyRecords_Rent;
    END;

    -- 2. تغيير اسم EarnedRent إلى RentDue
    IF COL_LENGTH('dbo.VehicleDailyRecords', 'EarnedRent') IS NOT NULL
       AND COL_LENGTH('dbo.VehicleDailyRecords', 'RentDue') IS NULL
    BEGIN
        EXEC sys.sp_rename
            N'dbo.VehicleDailyRecords.EarnedRent',
            N'RentDue',
            N'COLUMN';
    END;

    IF COL_LENGTH('dbo.VehicleDailyRecords', 'RentDue') IS NULL
        THROW 51002, 'RentDue column was not found.', 1;

    -- 3. إضافة قيد الإيجار المستحق
    IF NOT EXISTS (
        SELECT 1
        FROM sys.check_constraints
        WHERE parent_object_id = OBJECT_ID('dbo.VehicleDailyRecords')
          AND name = 'CK_VehicleDailyRecords_RentDue'
    )
    BEGIN
        EXEC sys.sp_executesql N'
            ALTER TABLE dbo.VehicleDailyRecords
            ADD CONSTRAINT CK_VehicleDailyRecords_RentDue
            CHECK (RentDue >= 0);
        ';
    END;

    -- 4. إضافة المسؤول عن الإيجار
    IF COL_LENGTH('dbo.VehicleDailyRecords', 'RentResponsibility') IS NULL
    BEGIN
        ALTER TABLE dbo.VehicleDailyRecords
        ADD RentResponsibility NVARCHAR(20) NOT NULL;
    END;

    -- 5. تحديد القيم المسموح بها
    IF NOT EXISTS (
        SELECT 1
        FROM sys.check_constraints
        WHERE parent_object_id = OBJECT_ID('dbo.VehicleDailyRecords')
          AND name = 'CK_VehicleDailyRecords_RentResponsibility'
    )
    BEGIN
        EXEC sys.sp_executesql N'
            ALTER TABLE dbo.VehicleDailyRecords
            ADD CONSTRAINT CK_VehicleDailyRecords_RentResponsibility
            CHECK (RentResponsibility IN (N''Driver'', N''Company''));
        ';
    END;

    COMMIT TRANSACTION;

    PRINT 'Daily rent structure updated successfully.';

    -- عرض الأعمدة الجديدة
    SELECT
        COLUMN_NAME,
        DATA_TYPE,
        IS_NULLABLE
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_NAME = 'VehicleDailyRecords'
    ORDER BY ORDINAL_POSITION;

END TRY
BEGIN CATCH

    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;

    THROW;

END CATCH;