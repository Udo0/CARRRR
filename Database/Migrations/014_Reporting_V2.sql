SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

-- Monthly cash flow from recorded operations.
-- Debt settlements are not new rental revenue.

-- Reporting V2: consistent financial report reads.
IF @@TRANCOUNT <> 0
    THROW 51503, 'Snapshot configuration requires no active transaction.', 1;

IF NOT EXISTS (
    SELECT 1
    FROM sys.databases
    WHERE database_id = DB_ID()
      AND snapshot_isolation_state = 1
)
BEGIN
    ALTER DATABASE CURRENT SET ALLOW_SNAPSHOT_ISOLATION ON;
END;

IF NOT EXISTS (
    SELECT 1
    FROM sys.databases
    WHERE database_id = DB_ID()
      AND snapshot_isolation_state = 1
)
    THROW 51504, 'Snapshot isolation configuration failed.', 1;

GO

CREATE OR ALTER VIEW dbo.vw_MonthlyFleetCashFlow
AS
WITH CashEvents AS
(
    SELECT
        DATEFROMPARTS(
            YEAR(RecordDate),
            MONTH(RecordDate),
            1
        ) AS MonthStart,
        CAST(AmountPaid AS decimal(28,2)) AS RentalCollections,
        CAST(0 AS decimal(28,2)) AS DebtCollections,
        CAST(0 AS decimal(28,2)) AS CompanyRefunds,
        CAST(0 AS decimal(28,2)) AS MaintenancePaid,
        CAST(0 AS decimal(28,2)) AS OtherExpensesPaid
    FROM dbo.VehicleDailyRecords

    UNION ALL

    SELECT
        DATEFROMPARTS(
            YEAR(TransactionDate),
            MONTH(TransactionDate),
            1
        ),
        0,
        CASE
            WHEN OperationType = N'DriverSettlement'
            THEN Amount ELSE 0
        END,
        CASE
            WHEN OperationType = N'CompanySettlement'
            THEN Amount ELSE 0
        END,
        0,
        0
    FROM dbo.DriverManualTransactions
    WHERE OperationType IN (
        N'DriverSettlement',
        N'CompanySettlement'
    )

    UNION ALL

    SELECT
        DATEFROMPARTS(
            YEAR(p.PaymentDateTime),
            MONTH(p.PaymentDateTime),
            1
        ),
        0,
        0,
        0,
        CASE
            WHEN e.ExpenseCategory IN (
                N'Maintenance',
                N'Oil Change',
                N'Spare Parts'
            )
            THEN p.Amount ELSE 0
        END,
        CASE
            WHEN e.ExpenseCategory NOT IN (
                N'Maintenance',
                N'Oil Change',
                N'Spare Parts'
            )
            THEN p.Amount ELSE 0
        END
    FROM dbo.VehicleExpensePayments p
    INNER JOIN dbo.VehicleExpenses e
        ON e.ExpenseID = p.ExpenseID
    WHERE p.PaidByParty = N'Company'
),
MonthlyTotals AS
(
    SELECT
        MonthStart,
        CAST(SUM(RentalCollections) AS decimal(28,2)) AS RentalCollections,
        CAST(SUM(DebtCollections) AS decimal(28,2)) AS DebtCollections,
        CAST(SUM(CompanyRefunds) AS decimal(28,2)) AS CompanyRefunds,
        CAST(SUM(MaintenancePaid) AS decimal(28,2)) AS MaintenancePaid,
        CAST(SUM(OtherExpensesPaid) AS decimal(28,2)) AS OtherExpensesPaid
    FROM CashEvents
    GROUP BY MonthStart
)
SELECT
    MonthStart,
    RentalCollections,
    DebtCollections,
    CompanyRefunds,
    MaintenancePaid,
    OtherExpensesPaid,
    CAST(
        MaintenancePaid + OtherExpensesPaid
        AS decimal(28,2)
    ) AS TotalCompanyExpenses,
    CAST(
        RentalCollections + DebtCollections
        AS decimal(28,2)
    ) AS TotalCashInflows,
    CAST(
        CompanyRefunds +
        MaintenancePaid +
        OtherExpensesPaid
        AS decimal(28,2)
    ) AS TotalCashOutflows,
    CAST(
        RentalCollections +
        DebtCollections -
        CompanyRefunds -
        MaintenancePaid -
        OtherExpensesPaid
        AS decimal(28,2)
    ) AS NetCashFlow
FROM MonthlyTotals;
GO

-- Monthly driver ledger activity.
-- Only explicit settlements represent cash movements.

CREATE OR ALTER VIEW dbo.vw_MonthlyDriverDebtActivity
AS
SELECT
    DriverID,
    DATEFROMPARTS(
        YEAR(TransactionDate),
        MONTH(TransactionDate),
        1
    ) AS MonthStart,

    SUM(
        CASE
            WHEN OperationType = N'DriverSettlement'
            THEN Amount ELSE 0
        END
    ) AS DebtCollections,

    SUM(
        CASE
            WHEN OperationType = N'CompanySettlement'
            THEN Amount ELSE 0
        END
    ) AS CompanyRefunds,

    SUM(
        CASE
            WHEN SourceType = N'DailyRentShortfall'
            THEN
                CASE
                    WHEN TransactionType = N'DriverOwesCompany'
                    THEN Amount ELSE -Amount
                END
            ELSE 0
        END
    ) AS AutomaticRentAdjustments,

    SUM(
        CASE
            WHEN SourceType IS NULL
             AND (
                 OperationType IS NULL
                 OR OperationType = N'ManualAdjustment'
             )
            THEN
                CASE
                    WHEN TransactionType = N'DriverOwesCompany'
                    THEN Amount ELSE -Amount
                END
            ELSE 0
        END
    ) AS ManualAdjustments,

    SUM(
        CASE
            WHEN TransactionType = N'DriverOwesCompany'
            THEN Amount ELSE -Amount
        END
    ) AS NetBalanceMovement,

    COUNT_BIG(*) AS TransactionCount

FROM dbo.DriverManualTransactions
GROUP BY
    DriverID,
    DATEFROMPARTS(
        YEAR(TransactionDate),
        MONTH(TransactionDate),
        1
    );
GO

-- Historical effective-date balances.
-- Positive: driver owes company.
-- Negative: company owes driver.

CREATE OR ALTER FUNCTION dbo.fn_DriverDebtBalanceAsOf
(
    @AsOfDate date
)
RETURNS TABLE
AS
RETURN
(
    SELECT
        d.DriverID,
        COALESCE(
            SUM(
                CASE
                    WHEN t.TransactionType = N'DriverOwesCompany'
                    THEN t.Amount
                    WHEN t.TransactionType = N'CompanyOwesDriver'
                    THEN -t.Amount
                    ELSE 0
                END
            ),
            0
        ) AS HistoricalBalance
    FROM dbo.Drivers d
    LEFT JOIN dbo.DriverManualTransactions t
        ON t.DriverID = d.DriverID
       AND t.TransactionDate <= @AsOfDate
    GROUP BY d.DriverID
);
GO

-- Read-only application permissions.

IF DATABASE_PRINCIPAL_ID(N'CarrrAppRole') IS NOT NULL
BEGIN
    GRANT SELECT ON dbo.vw_MonthlyFleetCashFlow
        TO CarrrAppRole;

    GRANT SELECT ON dbo.vw_MonthlyDriverDebtActivity
        TO CarrrAppRole;

    GRANT SELECT ON dbo.fn_DriverDebtBalanceAsOf
        TO CarrrAppRole;
END;
GO

PRINT 'Migration 014 - Reporting V2 completed.';
GO