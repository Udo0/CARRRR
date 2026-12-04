USE CarrrDB;
GO

-- هل الحقول تقبل NULL؟
SELECT
    t.name AS TableName,
    c.name AS ColumnName,
    TYPE_NAME(c.user_type_id) AS DataType,
    c.is_nullable AS IsNullable
FROM sys.tables t
JOIN sys.columns c ON c.object_id = t.object_id
WHERE
    (t.name = 'RentalAgreements'
     AND c.name IN ('DailyRent', 'WeeklyOffDay', 'StartDate', 'EndDate'))
    OR
    (t.name = 'DriverPayments'
     AND c.name IN ('Amount', 'PaymentMethod', 'PaymentDateTime'));

-- عرض شروط الدفع وأيام الإجازة كاملة
SELECT
    OBJECT_NAME(parent_object_id) AS TableName,
    name AS ConstraintName,
    definition AS FullDefinition
FROM sys.check_constraints
WHERE parent_object_id IN (
    OBJECT_ID('dbo.RentalAgreements'),
    OBJECT_ID('dbo.DriverPayments')
);