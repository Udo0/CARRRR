USE CarrrDB;
GO

-- 1) أعمدة كل الجداول وأنواع البيانات
SELECT
    t.name AS TableName,
    c.column_id AS ColumnOrder,
    c.name AS ColumnName,
    TYPE_NAME(c.user_type_id) AS DataType,
    c.max_length AS MaxLength,
    c.is_nullable AS IsNullable,
    dc.definition AS DefaultValue
FROM sys.tables t
JOIN sys.columns c
    ON t.object_id = c.object_id
LEFT JOIN sys.default_constraints dc
    ON c.default_object_id = dc.object_id
ORDER BY t.name, c.column_id;

-- 2) العلاقات بين الجداول (Foreign Keys)
SELECT
    fk.name AS ForeignKeyName,
    OBJECT_NAME(fk.parent_object_id) AS FromTable,
    COL_NAME(fkc.parent_object_id, fkc.parent_column_id) AS FromColumn,
    OBJECT_NAME(fk.referenced_object_id) AS ToTable,
    COL_NAME(fkc.referenced_object_id, fkc.referenced_column_id) AS ToColumn
FROM sys.foreign_keys fk
JOIN sys.foreign_key_columns fkc
    ON fk.object_id = fkc.constraint_object_id
ORDER BY FromTable, ForeignKeyName;

-- 3) شروط التحقق الموجودة (Check Constraints)
SELECT
    OBJECT_NAME(parent_object_id) AS TableName,
    name AS ConstraintName,
    definition AS RuleDefinition
FROM sys.check_constraints
ORDER BY TableName;

-- 4) البيانات الحالية في الجداول المهمة
SELECT * FROM dbo.Drivers;
SELECT * FROM dbo.Vehicles;
SELECT * FROM dbo.DriverAssignments;
SELECT * FROM dbo.RentalAgreements ORDER BY AgreementID;
SELECT * FROM dbo.VehicleDailyRecords ORDER BY RecordDate;
SELECT * FROM dbo.DriverPayments;