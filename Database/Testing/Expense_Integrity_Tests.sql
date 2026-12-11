USE CarrrDB_Test;
GO
SET NOCOUNT ON;
IF @@TRANCOUNT <> 0 THROW 51130,'Close existing transaction first.',1;
DECLARE @Results TABLE (TestName nvarchar(100), ExpectedError int, ActualError int);
DECLARE @ExpenseID int,@Err int,@DriverID int=(SELECT MIN(DriverID) FROM dbo.Drivers),@VehicleID int=(SELECT MIN(VehicleID) FROM dbo.Vehicles);
IF @DriverID IS NULL OR @VehicleID IS NULL THROW 51131,'Missing test fixtures.',1;
SET @Err=0;
BEGIN TRY
 BEGIN TRANSACTION;
 INSERT dbo.VehicleExpenses(VehicleID,ExpenseDate,ExpenseCategory,TotalAmount) VALUES(@VehicleID,'2026-12-12',N'Maintenance',1000);
 SET @ExpenseID=CONVERT(int,SCOPE_IDENTITY());
 INSERT dbo.VehicleExpensePayments(ExpenseID,PaymentDateTime,PaidByParty,PaidByDriverID,Amount) VALUES(@ExpenseID,SYSDATETIME(),N'Company',NULL,700);
 ROLLBACK TRANSACTION;
END TRY
BEGIN CATCH
 SET @Err=ERROR_NUMBER();
 IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
END CATCH;
INSERT @Results VALUES(N'Partial payment',0,@Err);
SET @Err=0;
BEGIN TRY
 BEGIN TRANSACTION;
 INSERT dbo.VehicleExpenses(VehicleID,ExpenseDate,ExpenseCategory,TotalAmount) VALUES(@VehicleID,'2026-12-12',N'Maintenance',1000);
 SET @ExpenseID=CONVERT(int,SCOPE_IDENTITY());
 INSERT dbo.VehicleExpensePayments(ExpenseID,PaymentDateTime,PaidByParty,PaidByDriverID,Amount) VALUES(@ExpenseID,SYSDATETIME(),N'Company',NULL,600);INSERT dbo.VehicleExpensePayments(ExpenseID,PaymentDateTime,PaidByParty,PaidByDriverID,Amount) VALUES(@ExpenseID,SYSDATETIME(),N'Driver',@DriverID,400);
 ROLLBACK TRANSACTION;
END TRY
BEGIN CATCH
 SET @Err=ERROR_NUMBER();
 IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
END CATCH;
INSERT @Results VALUES(N'Split full payment',0,@Err);
SET @Err=0;
BEGIN TRY
 BEGIN TRANSACTION;
 INSERT dbo.VehicleExpenses(VehicleID,ExpenseDate,ExpenseCategory,TotalAmount) VALUES(@VehicleID,'2026-12-12',N'Maintenance',1000);
 SET @ExpenseID=CONVERT(int,SCOPE_IDENTITY());
 INSERT dbo.VehicleExpensePayments(ExpenseID,PaymentDateTime,PaidByParty,PaidByDriverID,Amount) VALUES(@ExpenseID,SYSDATETIME(),N'Company',NULL,600);INSERT dbo.VehicleExpensePayments(ExpenseID,PaymentDateTime,PaidByParty,PaidByDriverID,Amount) VALUES(@ExpenseID,SYSDATETIME(),N'Company',NULL,500);
 ROLLBACK TRANSACTION;
END TRY
BEGIN CATCH
 SET @Err=ERROR_NUMBER();
 IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
END CATCH;
INSERT @Results VALUES(N'Excess payment',51021,@Err);
SET @Err=0;
BEGIN TRY
 BEGIN TRANSACTION;
 INSERT dbo.VehicleExpenses(VehicleID,ExpenseDate,ExpenseCategory,TotalAmount) VALUES(@VehicleID,'2026-12-12',N'Maintenance',1000);
 SET @ExpenseID=CONVERT(int,SCOPE_IDENTITY());
 INSERT dbo.VehicleExpenseAllocations(ExpenseID,ResponsibleParty,Amount) VALUES(@ExpenseID,N'Company',1000);
 ROLLBACK TRANSACTION;
END TRY
BEGIN CATCH
 SET @Err=ERROR_NUMBER();
 IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
END CATCH;
INSERT @Results VALUES(N'Full allocation',0,@Err);
SET @Err=0;
BEGIN TRY
 BEGIN TRANSACTION;
 INSERT dbo.VehicleExpenses(VehicleID,ExpenseDate,ExpenseCategory,TotalAmount) VALUES(@VehicleID,'2026-12-12',N'Maintenance',1000);
 SET @ExpenseID=CONVERT(int,SCOPE_IDENTITY());
 INSERT dbo.VehicleExpenseAllocations(ExpenseID,ResponsibleParty,Amount) VALUES(@ExpenseID,N'Company',1100);
 ROLLBACK TRANSACTION;
END TRY
BEGIN CATCH
 SET @Err=ERROR_NUMBER();
 IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
END CATCH;
INSERT @Results VALUES(N'Excess allocation',51022,@Err);
SET @Err=0;
BEGIN TRY
 BEGIN TRANSACTION;
 INSERT dbo.VehicleExpenses(VehicleID,ExpenseDate,ExpenseCategory,TotalAmount) VALUES(@VehicleID,'2026-12-12',N'Maintenance',1000);
 SET @ExpenseID=CONVERT(int,SCOPE_IDENTITY());
 INSERT dbo.VehicleExpensePayments(ExpenseID,PaymentDateTime,PaidByParty,PaidByDriverID,Amount) VALUES(@ExpenseID,SYSDATETIME(),N'Company',NULL,1000);UPDATE dbo.VehicleExpenses SET TotalAmount=800 WHERE ExpenseID=@ExpenseID;
 ROLLBACK TRANSACTION;
END TRY
BEGIN CATCH
 SET @Err=ERROR_NUMBER();
 IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
END CATCH;
INSERT @Results VALUES(N'Reduce total below payments',51023,@Err);
SET @Err=0;
BEGIN TRY
 BEGIN TRANSACTION;
 INSERT dbo.VehicleExpenses(VehicleID,ExpenseDate,ExpenseCategory,TotalAmount) VALUES(@VehicleID,'2026-12-12',N'Maintenance',1000);
 SET @ExpenseID=CONVERT(int,SCOPE_IDENTITY());
 INSERT dbo.VehicleExpenseAllocations(ExpenseID,ResponsibleParty,Amount) VALUES(@ExpenseID,N'Company',1000);UPDATE dbo.VehicleExpenses SET TotalAmount=800 WHERE ExpenseID=@ExpenseID;
 ROLLBACK TRANSACTION;
END TRY
BEGIN CATCH
 SET @Err=ERROR_NUMBER();
 IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
END CATCH;
INSERT @Results VALUES(N'Reduce total below allocations',51023,@Err);
SET @Err=0;
BEGIN TRY
 BEGIN TRANSACTION;
 INSERT dbo.VehicleExpenses(VehicleID,ExpenseDate,ExpenseCategory,TotalAmount) VALUES(@VehicleID,'2026-12-12',N'Maintenance',1000);
 SET @ExpenseID=CONVERT(int,SCOPE_IDENTITY());
 DECLARE @Before int=(SELECT COUNT(*) FROM dbo.DriverManualTransactions WHERE DriverID=@DriverID); INSERT dbo.VehicleExpensePayments(ExpenseID,PaymentDateTime,PaidByParty,PaidByDriverID,Amount) VALUES(@ExpenseID,SYSDATETIME(),N'Company',NULL,600); INSERT dbo.VehicleExpensePayments(ExpenseID,PaymentDateTime,PaidByParty,PaidByDriverID,Amount) VALUES(@ExpenseID,SYSDATETIME(),N'Driver',@DriverID,400); INSERT dbo.VehicleExpenseAllocations(ExpenseID,ResponsibleParty,Amount) VALUES(@ExpenseID,N'Company',1000); IF @Before<>(SELECT COUNT(*) FROM dbo.DriverManualTransactions WHERE DriverID=@DriverID) THROW 51132,'Unexpected ledger entry.',1;
 ROLLBACK TRANSACTION;
END TRY
BEGIN CATCH
 SET @Err=ERROR_NUMBER();
 IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
END CATCH;
INSERT @Results VALUES(N'Expense does not create driver debt',0,@Err);
SELECT *,CASE WHEN ExpectedError=ActualError THEN 'PASS' ELSE 'FAIL' END AS TestResult FROM @Results;
IF EXISTS(SELECT 1 FROM @Results WHERE ExpectedError<>ActualError) THROW 51133,'Expense integrity tests failed.',1;
GO
