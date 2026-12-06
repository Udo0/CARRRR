USE CarrrDB;
GO

-- حالة الأعمدة والـ Default Constraints
SELECT
    t.name AS TableName,
    c.name AS ColumnName,
    TYPE_NAME(c.user_type_id) AS DataType,
    c.is_nullable AS IsNullable,
    dc.name AS DefaultConstraintName,
    dc.definition AS DefaultDefinition
FROM sys.tables t
JOIN sys.columns c
    ON t.object_id = c.object_id
LEFT JOIN sys.default_constraints dc
    ON c.default_object_id = dc.object_id
WHERE t.name IN (
    'VehicleDailyRecords',
    'DriverPayments'
)
ORDER BY t.name, c.column_id;

-- شروط الدفع والإيجار
SELECT
    OBJECT_NAME(parent_object_id) AS TableName,
    name AS ConstraintName,
    definition AS FullDefinition
FROM sys.check_constraints
WHERE parent_object_id IN (
    OBJECT_ID('dbo.VehicleDailyRecords'),
    OBJECT_ID('dbo.DriverPayments')
);