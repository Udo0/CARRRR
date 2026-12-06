USE CarrrDB;
GO

SELECT DB_NAME() AS CurrentDatabase;

-- Payment table columns
SELECT
    COLUMN_NAME,
    DATA_TYPE,
    IS_NULLABLE
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_NAME = 'DriverPayments'
ORDER BY ORDINAL_POSITION;

-- Allowed payment methods
SELECT
    name AS ConstraintName,
    definition AS AllowedPaymentMethods
FROM sys.check_constraints
WHERE parent_object_id = OBJECT_ID('dbo.DriverPayments');

-- Daily record allowed statuses and responsibilities
SELECT
    name AS ConstraintName,
    definition AS AllowedValues
FROM sys.check_constraints
WHERE parent_object_id = OBJECT_ID('dbo.VehicleDailyRecords');