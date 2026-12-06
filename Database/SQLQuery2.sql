USE CarrrDB;
GO

-- 1. التأكد من وجود الجداول والـ View
SELECT
    name AS ObjectName,
    type_desc AS ObjectType
FROM sys.objects
WHERE name IN (
    'VehicleDailyRecords',
    'DriverPayments',
    'VehicleExpenses',
    'VehicleExpensePayments',
    'VehicleExpenseAllocations',
    'VehicleReserveRates',
    'VehicleReserveTransactions',
    'DriverRefunds',
    'vw_DriverBalances'
)
ORDER BY type_desc, name;

-- 2. مراجعة أعمدة التسجيل اليومي والدفعات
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

-- 3. أعداد السجلات الحالية
SELECT 'Daily Records' AS Item, COUNT(*) AS Total
FROM dbo.VehicleDailyRecords
UNION ALL
SELECT 'Driver Payments', COUNT(*)
FROM dbo.DriverPayments
UNION ALL
SELECT 'Expenses', COUNT(*)
FROM dbo.VehicleExpenses
UNION ALL
SELECT 'Expense Payments', COUNT(*)
FROM dbo.VehicleExpensePayments
UNION ALL
SELECT 'Expense Allocations', COUNT(*)
FROM dbo.VehicleExpenseAllocations;