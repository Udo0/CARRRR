SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() <> N'CarrrDB_Test'
    THROW 51410, 'Unsafe database target.', 1;

IF @@TRANCOUNT <> 0
    THROW 51411, 'Existing transaction detected.', 1;

DECLARE @DriverID int = 1;
DECLARE @VehicleID int = 1;
DECLARE @Date date = '20261216';
DECLARE @Month date = '20261201';

IF NOT EXISTS (
    SELECT 1 FROM dbo.Drivers
    WHERE DriverID = @DriverID
)
    THROW 51412, 'Test driver missing.', 1;

IF NOT EXISTS (
    SELECT 1 FROM dbo.Vehicles
    WHERE VehicleID = @VehicleID
)
    THROW 51413, 'Test vehicle missing.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    DECLARE @LedgerCount bigint =
        (SELECT COUNT_BIG(*) FROM dbo.DriverManualTransactions);

    DECLARE @ExpenseCount bigint =
        (SELECT COUNT_BIG(*) FROM dbo.VehicleExpenses);

    DECLARE @PaymentCount bigint =
        (SELECT COUNT_BIG(*) FROM dbo.VehicleExpensePayments);

    SELECT *
    INTO #BeforeCash
    FROM dbo.vw_MonthlyFleetCashFlow
    WHERE MonthStart = @Month;

    SELECT *
    INTO #BeforeDebt
    FROM dbo.vw_MonthlyDriverDebtActivity
    WHERE DriverID = @DriverID
      AND MonthStart = @Month;

    DECLARE @BeforeBalance decimal(28,2);

    SELECT @BeforeBalance = HistoricalBalance
    FROM dbo.fn_DriverDebtBalanceAsOf(@Date)
    WHERE DriverID = @DriverID;

    -- Synthetic ledger transactions.

    INSERT dbo.DriverManualTransactions
    (
        DriverID,
        TransactionDate,
        TransactionType,
        Amount,
        Reason,
        RequestID,
        OperationType,
        PaymentMethod
    )
    VALUES
    (
        @DriverID, @Date,
        N'DriverOwesCompany', 1000,
        N'Synthetic reporting adjustment',
        NEWID(), N'ManualAdjustment', NULL
    ),
    (
        @DriverID, @Date,
        N'CompanyOwesDriver', 500,
        N'Synthetic reporting collection',
        NEWID(), N'DriverSettlement', N'Cash'
    ),
    (
        @DriverID, @Date,
        N'DriverOwesCompany', 200,
        N'Synthetic reporting refund',
        NEWID(), N'CompanySettlement', N'Wallet'
    );

    -- Synthetic expenses and payments.

    DECLARE @ExpenseID int;

    DECLARE @Expenses TABLE
    (
        Category nvarchar(50),
        Amount decimal(18,2),
        Payer nvarchar(20)
    );

    INSERT @Expenses VALUES
        (N'Maintenance', 300, N'Company'),
        (N'Oil Change', 150, N'Company'),
        (N'Spare Parts', 100, N'Company'),
        (N'Fuel', 50, N'Company'),
        (N'Maintenance', 400, N'Driver');

    DECLARE @Category nvarchar(50);
    DECLARE @Amount decimal(18,2);
    DECLARE @Payer nvarchar(20);

    DECLARE expense_cursor CURSOR LOCAL FAST_FORWARD
    FOR SELECT Category, Amount, Payer FROM @Expenses;

    OPEN expense_cursor;

    FETCH NEXT FROM expense_cursor
    INTO @Category, @Amount, @Payer;

    WHILE @@FETCH_STATUS = 0
    BEGIN
        INSERT dbo.VehicleExpenses
        (
            VehicleID,
            ExpenseDate,
            ExpenseCategory,
            TotalAmount,
            Description
        )
        VALUES
        (
            @VehicleID,
            @Date,
            @Category,
            @Amount,
            N'Synthetic reporting test'
        );

        SET @ExpenseID = CONVERT(int, SCOPE_IDENTITY());

        INSERT dbo.VehicleExpensePayments
        (
            ExpenseID,
            PaymentDateTime,
            PaidByParty,
            PaidByDriverID,
            Amount
        )
        VALUES
        (
            @ExpenseID,
            @Date,
            @Payer,
            CASE WHEN @Payer = N'Driver'
                 THEN @DriverID ELSE NULL END,
            @Amount
        );

        FETCH NEXT FROM expense_cursor
        INTO @Category, @Amount, @Payer;
    END;

    CLOSE expense_cursor;
    DEALLOCATE expense_cursor;

    -- Verify cash flow changes.

    IF NOT EXISTS (
        SELECT 1
        FROM dbo.vw_MonthlyFleetCashFlow a
        LEFT JOIN #BeforeCash b
            ON b.MonthStart = a.MonthStart
        WHERE a.MonthStart = @Month
          AND a.RentalCollections -
              COALESCE(b.RentalCollections,0) = 0
          AND a.DebtCollections -
              COALESCE(b.DebtCollections,0) = 500
          AND a.CompanyRefunds -
              COALESCE(b.CompanyRefunds,0) = 200
          AND a.MaintenancePaid -
              COALESCE(b.MaintenancePaid,0) = 550
          AND a.OtherExpensesPaid -
              COALESCE(b.OtherExpensesPaid,0) = 50
          AND a.TotalCompanyExpenses -
              COALESCE(b.TotalCompanyExpenses,0) = 600
          AND a.TotalCashInflows -
              COALESCE(b.TotalCashInflows,0) = 500
          AND a.TotalCashOutflows -
              COALESCE(b.TotalCashOutflows,0) = 800
          AND a.NetCashFlow -
              COALESCE(b.NetCashFlow,0) = -300
    )
        THROW 51414, 'Fleet cash flow mismatch.', 1;

    PRINT 'PASS: Fleet cash flow calculations.';
    PRINT 'PASS: Maintenance classification.';
    PRINT 'PASS: Driver-paid expenses excluded.';
    PRINT 'PASS: No duplicate rental revenue.';

    -- Verify driver debt activity.

    IF NOT EXISTS (
        SELECT 1
        FROM dbo.vw_MonthlyDriverDebtActivity a
        LEFT JOIN #BeforeDebt b
            ON b.DriverID = a.DriverID
           AND b.MonthStart = a.MonthStart
        WHERE a.DriverID = @DriverID
          AND a.MonthStart = @Month
          AND a.DebtCollections -
              COALESCE(b.DebtCollections,0) = 500
          AND a.CompanyRefunds -
              COALESCE(b.CompanyRefunds,0) = 200
          AND a.ManualAdjustments -
              COALESCE(b.ManualAdjustments,0) = 1000
          AND a.AutomaticRentAdjustments -
              COALESCE(b.AutomaticRentAdjustments,0) = 0
          AND a.NetBalanceMovement -
              COALESCE(b.NetBalanceMovement,0) = 700
          AND a.TransactionCount -
              COALESCE(b.TransactionCount,0) = 3
    )
        THROW 51415, 'Driver debt activity mismatch.', 1;

    PRINT 'PASS: Driver debt activity.';
    PRINT 'PASS: Manual adjustments excluded from cash flow.';

    -- Verify historical effective-date balance.

    IF NOT EXISTS (
        SELECT 1
        FROM dbo.fn_DriverDebtBalanceAsOf(@Date)
        WHERE DriverID = @DriverID
          AND HistoricalBalance = @BeforeBalance + 700
    )
        THROW 51416, 'Historical balance mismatch.', 1;

    PRINT 'PASS: Historical debt balance.';

    ROLLBACK TRANSACTION;

    IF (SELECT COUNT_BIG(*) FROM dbo.DriverManualTransactions)
        <> @LedgerCount
        THROW 51417, 'Ledger rollback mismatch.', 1;

    IF (SELECT COUNT_BIG(*) FROM dbo.VehicleExpenses)
        <> @ExpenseCount
        THROW 51418, 'Expense rollback mismatch.', 1;

    IF (SELECT COUNT_BIG(*) FROM dbo.VehicleExpensePayments)
        <> @PaymentCount
        THROW 51419, 'Payment rollback mismatch.', 1;

    PRINT 'PASS: Synthetic transaction rollback verified.';
    PRINT 'PASS: Original test record counts preserved.';

END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;

    THROW;
END CATCH;
