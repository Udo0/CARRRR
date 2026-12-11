USE CarrrDB_Test;
GO
SET NOCOUNT ON;
IF OBJECT_ID(N'dbo.trg_DriverManualTransactions_ProtectLedger', N'TR') IS NULL
    THROW 51120, 'Ledger protection trigger missing.', 1;
IF EXISTS (SELECT 1 FROM sys.triggers WHERE object_id=OBJECT_ID(N'dbo.trg_DriverManualTransactions_ProtectLedger') AND is_disabled=1)
    THROW 51121, 'Ledger protection trigger disabled.', 1;
IF @@TRANCOUNT <> 0
    THROW 51122, 'Close existing transaction before testing.', 1;

DECLARE @DriverID int = (SELECT MIN(DriverID) FROM dbo.Drivers);
IF @DriverID IS NULL THROW 51123, 'Test driver missing.', 1;
DECLARE @Cases TABLE (TestName nvarchar(100), ExpectedError int, ActualError int);
DECLARE @ID int, @Err int;
SET @Err=0;
BEGIN TRY
    BEGIN TRANSACTION;
    INSERT dbo.DriverManualTransactions (DriverID,TransactionDate,TransactionType,Amount,Reason)
    VALUES (@DriverID,'2026-12-12',N'DriverOwesCompany',100,N'Test original');
    SET @ID=CONVERT(int,SCOPE_IDENTITY());
    UPDATE dbo.DriverManualTransactions SET Amount=200 WHERE TransactionID=@ID;
    ROLLBACK TRANSACTION;
END TRY
BEGIN CATCH
    SET @Err=ERROR_NUMBER();
    IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
END CATCH;
INSERT @Cases VALUES (N'Direct ledger update',51011,@Err);
SET @Err=0;
BEGIN TRY
    BEGIN TRANSACTION;
    INSERT dbo.DriverManualTransactions (DriverID,TransactionDate,TransactionType,Amount,Reason)
    VALUES (@DriverID,'2026-12-12',N'DriverOwesCompany',100,N'Test original');
    SET @ID=CONVERT(int,SCOPE_IDENTITY());
    DELETE dbo.DriverManualTransactions WHERE TransactionID=@ID;
    ROLLBACK TRANSACTION;
END TRY
BEGIN CATCH
    SET @Err=ERROR_NUMBER();
    IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
END CATCH;
INSERT @Cases VALUES (N'Direct ledger delete',51011,@Err);
SET @Err=0;
BEGIN TRY
    BEGIN TRANSACTION;
    INSERT dbo.DriverManualTransactions (DriverID,TransactionDate,TransactionType,Amount,Reason)
    VALUES (@DriverID,'2026-12-12',N'DriverOwesCompany',100,N'Test original');
    SET @ID=CONVERT(int,SCOPE_IDENTITY());
    INSERT dbo.VehicleDailyRecords (VehicleID,AgreementID,RecordDate,DayStatus,RentDue,AmountPaid,RentResponsibility)
VALUES (1,2,'2026-12-12',N'Working Day',600,600,N'Driver');
DECLARE @DailyID int=CONVERT(int,SCOPE_IDENTITY());
INSERT dbo.DriverManualTransactions (DriverID,TransactionDate,TransactionType,Amount,Reason,SourceType,SourceDailyRecordID)
VALUES (@DriverID,'2026-12-12',N'DriverOwesCompany',100,N'Test forged entry',N'DailyRentShortfall',@DailyID);
    ROLLBACK TRANSACTION;
END TRY
BEGIN CATCH
    SET @Err=ERROR_NUMBER();
    IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
END CATCH;
INSERT @Cases VALUES (N'Forged automatic entry',51012,@Err);
SET @Err=0;
BEGIN TRY
    BEGIN TRANSACTION;
    INSERT dbo.DriverManualTransactions (DriverID,TransactionDate,TransactionType,Amount,Reason)
    VALUES (@DriverID,'2026-12-12',N'DriverOwesCompany',100,N'Test original');
    SET @ID=CONVERT(int,SCOPE_IDENTITY());
    INSERT dbo.DriverManualTransactions (DriverID,TransactionDate,TransactionType,Amount,Reason)
VALUES (@DriverID,'2026-12-12',N'CompanyOwesDriver',100,N'Test correction');
    ROLLBACK TRANSACTION;
END TRY
BEGIN CATCH
    SET @Err=ERROR_NUMBER();
    IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
END CATCH;
INSERT @Cases VALUES (N'Manual correcting entry',0,@Err);
SELECT TestName,ExpectedError,ActualError,CASE WHEN ExpectedError=ActualError THEN 'PASS' ELSE 'FAIL' END AS TestResult FROM @Cases;
IF EXISTS (SELECT 1 FROM @Cases WHERE ExpectedError<>ActualError)
    THROW 51124, 'Ledger protection test failed.', 1;
GO
