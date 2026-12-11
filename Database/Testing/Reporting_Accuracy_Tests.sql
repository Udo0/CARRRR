USE CarrrDB_Test;
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF @@TRANCOUNT <> 0 THROW 51140,'Close existing transaction first.',1;
BEGIN TRY
BEGIN TRANSACTION;
DECLARE @VehicleID int=1,@AgreementID int=2,@DriverID int=1,@ExpenseID int;
IF NOT EXISTS(SELECT 1 FROM dbo.RentalAgreements g JOIN dbo.DriverAssignments a ON a.AssignmentID=g.AssignmentID WHERE g.AgreementID=@AgreementID AND a.VehicleID=@VehicleID AND a.DriverID=@DriverID)
 THROW 51141,'Expected test fixture missing.',1;
IF EXISTS(SELECT 1 FROM dbo.VehicleDailyRecords WHERE RecordDate BETWEEN '20261201' AND '20261231' AND (VehicleID=@VehicleID OR AgreementID IN (SELECT g.AgreementID FROM dbo.RentalAgreements g JOIN dbo.DriverAssignments a ON a.AssignmentID=g.AssignmentID WHERE a.DriverID=@DriverID)))
 OR EXISTS(SELECT 1 FROM dbo.VehicleExpensePayments p JOIN dbo.VehicleExpenses e ON e.ExpenseID=p.ExpenseID WHERE e.VehicleID=@VehicleID AND p.PaymentDateTime>='20261201' AND p.PaymentDateTime<'20270101')
 THROW 51142,'Test month already contains data.',1;
INSERT dbo.VehicleDailyRecords(VehicleID,AgreementID,RecordDate,DayStatus,RentDue,AmountPaid,RentResponsibility)
SELECT @VehicleID,@AgreementID,d,s,r,p,N'Driver' FROM (VALUES
('20261212',N'Working Day',600,600),('20261213',N'Working Day',600,500),('20261214',N'Working Day',600,600),('20261215',N'Absent',600,0),('20261216',N'Working Day',600,600),('20261217',N'Working Day',600,600),('20261218',N'Off Day',0,0)) v(d,s,r,p);
INSERT dbo.VehicleExpenses(VehicleID,ExpenseDate,ExpenseCategory,TotalAmount,Description) VALUES(@VehicleID,'20261212',N'Maintenance',1000,N'Report test');
SET @ExpenseID=CONVERT(int,SCOPE_IDENTITY());
INSERT dbo.VehicleExpensePayments(ExpenseID,PaymentDateTime,PaidByParty,PaidByDriverID,Amount)
VALUES(@ExpenseID,'20261212',N'Company',NULL,600),(@ExpenseID,'20261212',N'Driver',@DriverID,400);
IF NOT EXISTS(SELECT 1 FROM dbo.vw_WeeklyDriverPerformance WHERE DriverID=@DriverID AND WeekStart='20261212' AND WorkedVehicleDays=5 AND AbsentVehicleDays=1 AND OffVehicleDays=1 AND RentDue=3600 AND AmountPaid=2900 AND DriverRentShortfall=700) THROW 51143,'Weekly report mismatch.',1;
IF NOT EXISTS(SELECT 1 FROM dbo.vw_MonthlyDriverPerformance WHERE DriverID=@DriverID AND MonthStart='20261201' AND WorkedVehicleDays=5 AND AbsentVehicleDays=1 AND OffVehicleDays=1 AND RentDue=3600 AND AmountPaid=2900 AND DriverRentShortfall=700) THROW 51144,'Monthly report mismatch.',1;
IF NOT EXISTS(SELECT 1 FROM dbo.vw_VehicleMaintenanceHistory WHERE ExpenseID=@ExpenseID AND TotalPaid=1000 AND CompanyPaid=600 AND UnpaidAmount=0) THROW 51145,'Maintenance history mismatch.',1;
IF NOT EXISTS(SELECT 1 FROM dbo.vw_MonthlyVehicleExpenses WHERE VehicleID=@VehicleID AND MonthStart='20261201' AND MaintenancePaid=1000 AND CompanyMaintenancePaid=600) THROW 51146,'Monthly expense mismatch.',1;
SELECT * FROM dbo.vw_WeeklyDriverPerformance WHERE DriverID=@DriverID AND WeekStart='20261212';
SELECT * FROM dbo.vw_MonthlyDriverPerformance WHERE DriverID=@DriverID AND MonthStart='20261201';
SELECT * FROM dbo.vw_VehicleMaintenanceHistory WHERE ExpenseID=@ExpenseID;
SELECT * FROM dbo.vw_MonthlyVehicleExpenses WHERE VehicleID=@VehicleID AND MonthStart='20261201';
ROLLBACK TRANSACTION;
SELECT 'PASS - Reporting assertions passed and test data rolled back' AS TestResult;
END TRY
BEGIN CATCH
IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
THROW;
END CATCH;
GO
