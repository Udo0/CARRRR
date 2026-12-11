-- Migration 004: expense amount integrity; no automatic driver debt.
IF DB_NAME() NOT IN (N'CarrrDB',N'CarrrDB_Test')
    THROW 51020, 'Unexpected database.', 1;
GO
CREATE OR ALTER TRIGGER dbo.trg_ExpensePayments_ValidateTotal
ON dbo.VehicleExpensePayments AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Lock decimal(10,2);
    SELECT @Lock=e.TotalAmount FROM dbo.VehicleExpenses e WITH (UPDLOCK,HOLDLOCK)
    JOIN (SELECT ExpenseID FROM inserted UNION SELECT ExpenseID FROM deleted) a ON a.ExpenseID=e.ExpenseID;
    IF EXISTS (
        SELECT 1 FROM dbo.VehicleExpenses e
        JOIN (SELECT ExpenseID FROM inserted UNION SELECT ExpenseID FROM deleted) a ON a.ExpenseID=e.ExpenseID
        WHERE (SELECT SUM(p.Amount) FROM dbo.VehicleExpensePayments p WHERE p.ExpenseID=e.ExpenseID)>e.TotalAmount
    ) THROW 51021, 'Expense payments exceed total expense.', 1;
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_ExpenseAllocations_ValidateTotal
ON dbo.VehicleExpenseAllocations AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Lock decimal(10,2);
    SELECT @Lock=e.TotalAmount FROM dbo.VehicleExpenses e WITH (UPDLOCK,HOLDLOCK)
    JOIN (SELECT ExpenseID FROM inserted UNION SELECT ExpenseID FROM deleted) a ON a.ExpenseID=e.ExpenseID;
    IF EXISTS (
        SELECT 1 FROM dbo.VehicleExpenses e
        JOIN (SELECT ExpenseID FROM inserted UNION SELECT ExpenseID FROM deleted) a ON a.ExpenseID=e.ExpenseID
        WHERE (SELECT SUM(p.Amount) FROM dbo.VehicleExpenseAllocations p WHERE p.ExpenseID=e.ExpenseID)>e.TotalAmount
    ) THROW 51022, 'Expense allocations exceed total expense.', 1;
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_VehicleExpenses_ProtectTotal
ON dbo.VehicleExpenses AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (
        SELECT 1 FROM inserted e
        WHERE (SELECT SUM(p.Amount) FROM dbo.VehicleExpensePayments p WHERE p.ExpenseID=e.ExpenseID)>e.TotalAmount
           OR (SELECT SUM(p.Amount) FROM dbo.VehicleExpenseAllocations p WHERE p.ExpenseID=e.ExpenseID)>e.TotalAmount
    ) THROW 51023, 'Expense total cannot be below recorded payments or allocations.', 1;
END;
GO
