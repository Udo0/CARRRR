SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() <> N'CarrrDB_Test'
    THROW 51430, 'Unsafe database target.', 1;

IF @@TRANCOUNT <> 0
    THROW 51431, 'Existing transaction detected.', 1;

DECLARE @December date = '20261201';
DECLARE @January date = '20270101';
DECLARE @RecordDate date = '20261231';

DECLARE @VehicleID int;
DECLARE @AgreementID int;
DECLARE @DriverID int;

SELECT TOP (1)
    @VehicleID = a.VehicleID,
    @AgreementID = g.AgreementID,
    @DriverID = a.DriverID
FROM dbo.RentalAgreements g
JOIN dbo.DriverAssignments a
    ON a.AssignmentID = g.AssignmentID
WHERE g.StartDate <= @RecordDate
AND (
    g.EndDate IS NULL
    OR g.EndDate >= @RecordDate
)
AND CONVERT(date,a.StartDateTime) <= @RecordDate
AND (
    a.EndDateTime IS NULL
    OR CONVERT(date,a.EndDateTime) >= @RecordDate
)
AND NOT EXISTS (
    SELECT 1
    FROM dbo.VehicleDailyRecords r
    WHERE r.VehicleID = a.VehicleID
    AND r.RecordDate = @RecordDate
)
ORDER BY a.VehicleID, g.AgreementID;

IF @AgreementID IS NULL
    THROW 51432, 'Suitable test agreement missing.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    DECLARE @RecordCount bigint =
        (SELECT COUNT_BIG(*) FROM dbo.VehicleDailyRecords);

    DECLARE @LedgerCount bigint =
        (SELECT COUNT_BIG(*) FROM dbo.DriverManualTransactions);

    DECLARE @ExpenseCount bigint =
        (SELECT COUNT_BIG(*) FROM dbo.VehicleExpenses);

    DECLARE @PaymentCount bigint =
        (SELECT COUNT_BIG(*) FROM dbo.VehicleExpensePayments);

    SELECT *
    INTO #BeforeCash
    FROM dbo.vw_MonthlyFleetCashFlow
    WHERE MonthStart IN (@December, @January);

    DECLARE @BeforeDecemberBalance decimal(28,2);
    DECLARE @BeforeJanuaryBalance decimal(28,2);

    SELECT @BeforeDecemberBalance = HistoricalBalance
    FROM dbo.fn_DriverDebtBalanceAsOf('20261231')
    WHERE DriverID = @DriverID;

    SELECT @BeforeJanuaryBalance = HistoricalBalance
    FROM dbo.fn_DriverDebtBalanceAsOf('20270101')
    WHERE DriverID = @DriverID;

    -- December rental collection.

    INSERT dbo.VehicleDailyRecords
    (
        VehicleID,
        AgreementID,
        RecordDate,
        DayStatus,
        RentDue,
        AmountPaid,
        RentResponsibility,
        Notes
    )
    VALUES
    (
        @VehicleID,
        @AgreementID,
        @RecordDate,
        N'Working Day',
        800.75,
        600.75,
        N'Driver',
        N'Synthetic month boundary test'
    );

    -- January collection of outstanding debt.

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
        @DriverID,
        '20270101',
        N'CompanyOwesDriver',
        125.37,
        N'Synthetic boundary settlement',
        NEWID(),
        N'DriverSettlement',
        N'InstaPay'
    );

    -- Expense created in December, paid in January.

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
        '20261231',
        N'Oil Change',
        200.48,
        N'Synthetic boundary expense'
    );

    DECLARE @ExpenseID int =
        CONVERT(int,SCOPE_IDENTITY());

    INSERT dbo.VehicleExpensePayments
    (
        ExpenseID,
        PaymentDateTime,
        PaidByParty,
        Amount
    )
    VALUES
    (
        @ExpenseID,
        DATETIME2FROMPARTS(2027,1,1,0,0,0,0,7),
        N'Company',
        200.48
    );

    -- December assertions.

    IF NOT EXISTS (
        SELECT 1
        FROM dbo.vw_MonthlyFleetCashFlow a
        LEFT JOIN #BeforeCash b
            ON b.MonthStart = a.MonthStart
        WHERE a.MonthStart = @December
        AND a.RentalCollections -
            COALESCE(b.RentalCollections,0) = 600.75
        AND a.DebtCollections -
            COALESCE(b.DebtCollections,0) = 0
        AND a.TotalCompanyExpenses -
            COALESCE(b.TotalCompanyExpenses,0) = 0
        AND a.NetCashFlow -
            COALESCE(b.NetCashFlow,0) = 600.75
    )
        THROW 51433, 'December cash flow mismatch.', 1;

    PRINT 'PASS: December rental collection.';

    -- January assertions.

    IF NOT EXISTS (
        SELECT 1
        FROM dbo.vw_MonthlyFleetCashFlow a
        LEFT JOIN #BeforeCash b
            ON b.MonthStart = a.MonthStart
        WHERE a.MonthStart = @January
        AND a.RentalCollections -
            COALESCE(b.RentalCollections,0) = 0
        AND a.DebtCollections -
            COALESCE(b.DebtCollections,0) = 125.37
        AND a.MaintenancePaid -
            COALESCE(b.MaintenancePaid,0) = 200.48
        AND a.NetCashFlow -
            COALESCE(b.NetCashFlow,0) = -75.11
    )
        THROW 51434, 'January cash flow mismatch.', 1;

    PRINT 'PASS: January debt collection.';
    PRINT 'PASS: Expense payment-date recognition.';
    PRINT 'PASS: Fractional amounts inside reporting view.';

    -- Historical balance before and after settlement.

    IF NOT EXISTS (
        SELECT 1
        FROM dbo.fn_DriverDebtBalanceAsOf('20261231')
        WHERE DriverID = @DriverID
        AND HistoricalBalance =
            @BeforeDecemberBalance + 200.00
    )
        THROW 51435, 'December debt balance mismatch.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM dbo.fn_DriverDebtBalanceAsOf('20270101')
        WHERE DriverID = @DriverID
        AND HistoricalBalance =
            @BeforeJanuaryBalance + 74.63
    )
        THROW 51436, 'January debt balance mismatch.', 1;

    PRINT 'PASS: Historical month-end debt balance.';
    PRINT 'PASS: Automatic shortfall and settlement integration.';

    ROLLBACK TRANSACTION;

    IF (SELECT COUNT_BIG(*) FROM dbo.VehicleDailyRecords)
        <> @RecordCount
        THROW 51437, 'Daily record rollback mismatch.', 1;

    IF (SELECT COUNT_BIG(*) FROM dbo.DriverManualTransactions)
        <> @LedgerCount
        THROW 51438, 'Ledger rollback mismatch.', 1;

    IF (SELECT COUNT_BIG(*) FROM dbo.VehicleExpenses)
        <> @ExpenseCount
        THROW 51439, 'Expense rollback mismatch.', 1;

    IF (SELECT COUNT_BIG(*) FROM dbo.VehicleExpensePayments)
        <> @PaymentCount
        THROW 51440, 'Payment rollback mismatch.', 1;

    PRINT 'PASS: All synthetic records rolled back.';
    PRINT 'PASS: Original record counts preserved.';

END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;

    THROW;
END CATCH;
