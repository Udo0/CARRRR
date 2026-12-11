USE CarrrDB;
GO

-- 1. Driver
SELECT * FROM dbo.Drivers;

-- 2. Vehicle
SELECT * FROM dbo.Vehicles;

-- 3. Assignment
SELECT * FROM dbo.DriverAssignments;

-- 4. Existing financial records
SELECT 'DriverPayments' AS TableName, COUNT(*) AS TotalRows
FROM dbo.DriverPayments
UNION ALL
SELECT 'VehicleExpenses', COUNT(*) FROM dbo.VehicleExpenses
UNION ALL
SELECT 'VehicleExpensePayments', COUNT(*) FROM dbo.VehicleExpensePayments
UNION ALL
SELECT 'VehicleExpenseAllocations', COUNT(*) FROM dbo.VehicleExpenseAllocations;

-- 5. November 14 staging record
SELECT *
FROM dbo.DriverDailyLogStaging
WHERE RecordDate = '2026-11-14';

-- 6. The six extra-payment days
SELECT RecordDate, AgreementID, RentDue, AmountPaid, ReportedBalance, ReviewStatus
FROM dbo.DriverDailyLogStaging
WHERE RecordDate IN (
    '2026-11-03',
    '2026-11-04',
    '2026-11-05',
    '2026-11-07',
    '2026-11-08',
    '2026-11-10'
)
ORDER BY RecordDate;