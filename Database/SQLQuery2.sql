USE CarrrDB;
GO

-- تفاصيل الحقول وأنواعها
SELECT
    t.name AS TableName,
    c.column_id,
    c.name AS ColumnName,
    TYPE_NAME(c.user_type_id) AS DataType,
    c.max_length,
    c.precision,
    c.scale,
    c.is_nullable,
    c.is_identity
FROM sys.tables t
JOIN sys.columns c
    ON c.object_id = t.object_id
WHERE t.name IN (
    'RentalAgreements',
    'VehicleDailyRecords',
    'DriverPayments'
)
ORDER BY t.name, c.column_id;

-- نص شروط الجداول بالكامل
SELECT
    OBJECT_NAME(parent_object_id) AS TableName,
    name AS ConstraintName,
    CAST(definition AS NVARCHAR(MAX)) AS FullRule
FROM sys.check_constraints
WHERE parent_object_id IN (
    OBJECT_ID('dbo.RentalAgreements'),
    OBJECT_ID('dbo.VehicleDailyRecords'),
    OBJECT_ID('dbo.DriverPayments')
);

-- الاتفاق الحالي
SELECT * FROM dbo.RentalAgreements;

-- طرق الدفع المسموح بها حاليًا ستظهر في شروط الجدول أعلاه