/*
    CarrrDB daily rent collection / shortfall tests.
    Run against CarrrDB_Test after installing the consolidated script
    or applying Migration 002. All test data is rolled back.
*/
USE CarrrDB_Test;
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

BEGIN TRANSACTION;

DECLARE @TestDate DATE = '2026-12-12';
DECLARE @VehicleID INT;
DECLARE @AgreementID INT;
DECLARE @DriverID INT;
DECLARE @DailyRecordID INT;
DECLARE @NetDebt DECIMAL(10,2);
DECLARE @LedgerRows INT;
DECLARE @ErrorCaught BIT = 0;
DECLARE @OriginalAgreementRate DECIMAL(10,2);

SELECT TOP (1)
    @VehicleID = da.VehicleID,
    @AgreementID = ra.AgreementID,
    @DriverID = da.DriverID
FROM dbo.RentalAgreements AS ra
INNER JOIN dbo.DriverAssignments AS da ON da.AssignmentID = ra.AssignmentID
WHERE ra.StartDate <= @TestDate
  AND (ra.EndDate IS NULL OR ra.EndDate >= @TestDate)
ORDER BY ra.StartDate DESC;

IF @VehicleID IS NULL OR @AgreementID IS NULL OR @DriverID IS NULL
    THROW 51100, 'Test fixture missing: expected an agreement active on 2026-12-12.', 1;

SELECT @OriginalAgreementRate = DailyRent
FROM dbo.RentalAgreements WHERE AgreementID = @AgreementID;

IF EXISTS
(
    SELECT 1 FROM dbo.VehicleDailyRecords
    WHERE VehicleID = @VehicleID AND RecordDate = @TestDate
)
    THROW 51101, 'Test date already exists for the selected vehicle. Choose another test date.', 1;

INSERT INTO dbo.VehicleDailyRecords
(
    VehicleID, AgreementID, RecordDate, DayStatus,
    RentDue, AmountPaid, RentResponsibility, Notes
)
VALUES
(
    @VehicleID, @AgreementID, @TestDate, N'Working Day',
    600.00, 500.00, N'Driver', N'TEST ONLY - automatic rent shortfall'
);

SET @DailyRecordID = CONVERT(INT, SCOPE_IDENTITY());

SELECT @NetDebt = COALESCE(SUM(CASE
    WHEN TransactionType = N'DriverOwesCompany' THEN Amount
    ELSE -Amount END), 0)
FROM dbo.DriverManualTransactions
WHERE SourceType = N'DailyRentShortfall'
  AND SourceDailyRecordID = @DailyRecordID
  AND DriverID = @DriverID;

IF @NetDebt <> 100.00
    THROW 51102, 'Test failed: 600 due / 500 paid must create 100 debt.', 1;

-- Editing this day's RentDue must not change the agreement's DailyRent.
UPDATE dbo.VehicleDailyRecords
SET RentDue = 500.00
WHERE DailyRecordID = @DailyRecordID;

SELECT @NetDebt = COALESCE(SUM(CASE
    WHEN TransactionType = N'DriverOwesCompany' THEN Amount
    ELSE -Amount END), 0)
FROM dbo.DriverManualTransactions
WHERE SourceType = N'DailyRentShortfall'
  AND SourceDailyRecordID = @DailyRecordID
  AND DriverID = @DriverID;

IF @NetDebt <> 0.00
    THROW 51103, 'Test failed: 500 due / 500 paid must leave zero daily debt.', 1;

IF (SELECT DailyRent FROM dbo.RentalAgreements WHERE AgreementID = @AgreementID)
   <> @OriginalAgreementRate
    THROW 51104, 'Agreement daily rate unexpectedly changed.', 1;

-- Restore due to 600, record 450 collected: debt must become 150.
UPDATE dbo.VehicleDailyRecords
SET RentDue = 600.00, AmountPaid = 450.00
WHERE DailyRecordID = @DailyRecordID;

SELECT @NetDebt = COALESCE(SUM(CASE
    WHEN TransactionType = N'DriverOwesCompany' THEN Amount
    ELSE -Amount END), 0)
FROM dbo.DriverManualTransactions
WHERE SourceType = N'DailyRentShortfall'
  AND SourceDailyRecordID = @DailyRecordID
  AND DriverID = @DriverID;

IF @NetDebt <> 150.00
    THROW 51105, 'Test failed: 600 due / 450 paid must create 150 debt.', 1;

-- Repeating an unchanged update must not add a duplicate adjustment.
SELECT @LedgerRows = COUNT(*)
FROM dbo.DriverManualTransactions
WHERE SourceType = N'DailyRentShortfall'
  AND SourceDailyRecordID = @DailyRecordID;

UPDATE dbo.VehicleDailyRecords
SET Notes = Notes
WHERE DailyRecordID = @DailyRecordID;

IF @LedgerRows <>
(
    SELECT COUNT(*) FROM dbo.DriverManualTransactions
    WHERE SourceType = N'DailyRentShortfall'
      AND SourceDailyRecordID = @DailyRecordID
)
    THROW 51106, 'Test failed: an unchanged update created an extra ledger row.', 1;

-- Full payment clears the automatic shortfall through a balancing entry.
UPDATE dbo.VehicleDailyRecords
SET AmountPaid = 600.00
WHERE DailyRecordID = @DailyRecordID;

SELECT @NetDebt = COALESCE(SUM(CASE
    WHEN TransactionType = N'DriverOwesCompany' THEN Amount
    ELSE -Amount END), 0)
FROM dbo.DriverManualTransactions
WHERE SourceType = N'DailyRentShortfall'
  AND SourceDailyRecordID = @DailyRecordID
  AND DriverID = @DriverID;

IF @NetDebt <> 0.00
    THROW 51107, 'Test failed: full payment must clear the daily shortfall.', 1;

-- Overpayment is not supported and must be rejected by the CHECK constraint.
BEGIN TRY
    UPDATE dbo.VehicleDailyRecords
    SET AmountPaid = 600.01
    WHERE DailyRecordID = @DailyRecordID;
END TRY
BEGIN CATCH
    SET @ErrorCaught = 1;
END CATCH;

IF @ErrorCaught = 0
    THROW 51108, 'Test failed: AmountPaid greater than RentDue was accepted.', 1;

SELECT
    @DailyRecordID AS TestDailyRecordID,
    @DriverID AS TestDriverID,
    CAST(0.00 AS DECIMAL(10,2)) AS FinalNetDailyRentDebt,
    N'PASS - all assertions passed; transaction will be rolled back.' AS TestResult;

ROLLBACK TRANSACTION;
GO
