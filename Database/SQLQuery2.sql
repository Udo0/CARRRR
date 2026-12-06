USE CarrrDB;
GO

SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;

    IF OBJECT_ID('dbo.DriverDailyLogStaging', 'U') IS NULL
    BEGIN
        CREATE TABLE dbo.DriverDailyLogStaging
        (
            StagingID INT IDENTITY(1,1) PRIMARY KEY,
            RecordDate DATE NOT NULL,
            AgreementID INT NULL,

            SourceStatus NVARCHAR(30) NOT NULL,
            RentDue DECIMAL(10,2) NULL,
            RentResponsibility NVARCHAR(20) NULL,

            AmountPaid DECIMAL(10,2) NULL,

            ExpenseAmount DECIMAL(10,2) NULL,
            ExpenseDescription NVARCHAR(500) NULL,
            ExpensePayer NVARCHAR(20) NULL,

            DriverExpenseShare DECIMAL(10,2) NULL,
            CompanyExpenseShare DECIMAL(10,2) NULL,

            ReportedBalance DECIMAL(10,2) NULL,
            SourceNotes NVARCHAR(1000) NULL,

            ReviewStatus NVARCHAR(30) NOT NULL
                CONSTRAINT DF_DailyLogStaging_ReviewStatus
                DEFAULT N'Pending',

            CreatedAt DATETIME2(7) NOT NULL
                CONSTRAINT DF_DailyLogStaging_CreatedAt
                DEFAULT SYSDATETIME(),

            CONSTRAINT UQ_DailyLogStaging_RecordDate
                UNIQUE (RecordDate),

            CONSTRAINT FK_DailyLogStaging_Agreement
                FOREIGN KEY (AgreementID)
                REFERENCES dbo.RentalAgreements(AgreementID),

            CONSTRAINT CK_DailyLogStaging_Status
                CHECK (SourceStatus IN (
                    N'Normal',
                    N'Off Day',
                    N'Maintenance Day',
                    N'Driver License Seized',
                    N'Not Reported'
                )),

            CONSTRAINT CK_DailyLogStaging_Responsibility
                CHECK (
                    RentResponsibility IS NULL
                    OR RentResponsibility IN (
                        N'Driver', N'Company', N'Unknown'
                    )
                ),

            CONSTRAINT CK_DailyLogStaging_ExpensePayer
                CHECK (
                    ExpensePayer IS NULL
                    OR ExpensePayer IN (
                        N'Company', N'Driver',
                        N'Vehicle Owner', N'Unknown'
                    )
                ),

            CONSTRAINT CK_DailyLogStaging_Amounts
                CHECK (
                    (RentDue IS NULL OR RentDue >= 0)
                    AND (AmountPaid IS NULL OR AmountPaid > 0)
                    AND (ExpenseAmount IS NULL OR ExpenseAmount > 0)
                    AND (DriverExpenseShare IS NULL OR DriverExpenseShare >= 0)
                    AND (CompanyExpenseShare IS NULL OR CompanyExpenseShare >= 0)
                ),

            CONSTRAINT CK_DailyLogStaging_ReviewStatus
                CHECK (ReviewStatus IN (
                    N'Pending', N'Needs Clarification',
                    N'Ready', N'Posted'
                ))
        );
    END;

    DECLARE @Raw TABLE
    (
        RecordDate DATE,
        AgreementID INT,
        SourceStatus NVARCHAR(30),
        RentDue DECIMAL(10,2),
        RentResponsibility NVARCHAR(20),
        AmountPaid DECIMAL(10,2),
        ExpenseAmount DECIMAL(10,2),
        ExpenseDescription NVARCHAR(500),
        ExpensePayer NVARCHAR(20),
        DriverExpenseShare DECIMAL(10,2),
        CompanyExpenseShare DECIMAL(10,2),
        ReportedBalance DECIMAL(10,2),
        SourceNotes NVARCHAR(1000)
    );

    INSERT INTO @Raw VALUES

    -- September 2026
    ('2026-09-29',1,N'Normal',700,N'Driver',700,500,
     N'License renewal receipt',N'Unknown',NULL,NULL,NULL,
     N'Expense payer and responsibility not specified.'),

    ('2026-09-30',1,N'Normal',700,N'Driver',700,NULL,NULL,NULL,NULL,NULL,NULL,NULL),

    -- October 2026
    ('2026-10-01',1,N'Normal',700,N'Driver',700,NULL,NULL,NULL,NULL,NULL,NULL,NULL),

    ('2026-10-02',1,N'Not Reported',NULL,N'Unknown',NULL,NULL,NULL,NULL,NULL,NULL,NULL,
     N'No daily entry supplied for this date. Needs review.'),

    ('2026-10-03',1,N'Normal',700,N'Driver',700,NULL,NULL,NULL,NULL,NULL,NULL,NULL),

    ('2026-10-04',1,N'Maintenance Day',700,N'Driver',NULL,500,
     N'Maintenance - غير كبلن خارجي',N'Company',NULL,NULL,NULL,
     N'User reported paying the maintenance cost. Financial responsibility not specified.'),

    ('2026-10-05',1,N'Normal',700,N'Driver',700,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
    ('2026-10-06',1,N'Normal',700,N'Driver',700,NULL,NULL,NULL,NULL,NULL,NULL,NULL),

    ('2026-10-07',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
    ('2026-10-08',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),

    ('2026-10-09',2,N'Off Day',NULL,N'Unknown',NULL,NULL,NULL,NULL,NULL,NULL,NULL,
     N'Off day. Responsibility not specified.'),

    ('2026-10-10',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
    ('2026-10-11',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
    ('2026-10-12',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),

    ('2026-10-13',2,N'Normal',600,N'Driver',600,500,
     N'License renewal receipt',N'Unknown',NULL,NULL,NULL,
     N'Expense payer and responsibility not specified.'),

    ('2026-10-14',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
    ('2026-10-15',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
    ('2026-10-16',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),

    ('2026-10-17',2,N'Off Day',0,N'Company',NULL,NULL,NULL,NULL,NULL,NULL,NULL,
     N'Company off - birth of a new baby girl.'),

    ('2026-10-18',2,N'Off Day',0,N'Company',NULL,NULL,NULL,NULL,NULL,NULL,NULL,
     N'Company off - birth of a new baby girl.'),

    ('2026-10-19',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
    ('2026-10-20',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
    ('2026-10-21',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),

    ('2026-10-22',2,N'Off Day',NULL,N'Unknown',NULL,NULL,NULL,NULL,NULL,NULL,NULL,
     N'Off day. Responsibility not specified.'),

    ('2026-10-23',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
    ('2026-10-24',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),

    ('2026-10-25',2,N'Off Day',0,N'Company',NULL,NULL,NULL,NULL,NULL,NULL,NULL,
     N'Company off - driver daughter was sick.'),

    ('2026-10-26',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
    ('2026-10-27',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
    ('2026-10-28',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
    ('2026-10-29',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),

    ('2026-10-30',2,N'Off Day',NULL,N'Unknown',NULL,NULL,NULL,NULL,NULL,NULL,NULL,
     N'Off day. Responsibility not specified.'),

    ('2026-10-31',2,N'Normal',600,N'Driver',550,NULL,NULL,NULL,NULL,NULL,-50,
     N'Reported driver balance: -50.'),

    -- November 2026
    ('2026-11-01',2,N'Normal',600,N'Driver',650,NULL,NULL,NULL,NULL,NULL,0,
     N'Reported driver balance: 0.'),

    ('2026-11-02',2,N'Off Day',600,N'Driver',NULL,NULL,NULL,NULL,NULL,NULL,-600,
     N'Driver off. Full daily rent charged to driver.'),

    ('2026-11-03',2,N'Normal',600,N'Driver',700,NULL,NULL,NULL,NULL,NULL,-500,
     N'Reported driver balance: -500.'),

    ('2026-11-04',2,N'Normal',600,N'Driver',700,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
    ('2026-11-05',2,N'Normal',600,N'Driver',700,NULL,NULL,NULL,NULL,NULL,NULL,NULL),

    ('2026-11-06',2,N'Off Day',NULL,N'Unknown',NULL,NULL,NULL,NULL,NULL,NULL,NULL,
     N'Off day. Responsibility not specified.'),

    ('2026-11-07',2,N'Normal',600,N'Driver',700,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
    ('2026-11-08',2,N'Normal',600,N'Driver',700,NULL,NULL,NULL,NULL,NULL,NULL,NULL),

    ('2026-11-09',2,N'Off Day',NULL,N'Unknown',NULL,NULL,NULL,NULL,NULL,NULL,NULL,
     N'Off day. Responsibility not specified.'),

    ('2026-11-10',2,N'Normal',600,N'Driver',700,NULL,NULL,NULL,NULL,NULL,0,
     N'Reported driver balance: 0.'),

    ('2026-11-11',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
    ('2026-11-12',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),

    ('2026-11-13',2,N'Off Day',NULL,N'Unknown',NULL,NULL,NULL,NULL,NULL,NULL,NULL,
     N'Off day. Responsibility not specified.'),

    ('2026-11-14',2,N'Maintenance Day',600,N'Driver',NULL,2000,
     N'Maintenance',N'Unknown',1000,1000,-700,
     N'Maintenance split: 1000 driver and 1000 company. Payer not specified. Reported driver balance: -700.'),

    ('2026-11-15',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
    ('2026-11-16',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),

    ('2026-11-17',2,N'Normal',600,N'Driver',700,NULL,NULL,NULL,NULL,NULL,-600,
     N'Reported driver balance: -600.'),

    ('2026-11-18',2,N'Off Day',NULL,N'Unknown',NULL,NULL,
     N'Spare tire damaged; driver paid for tire repair, but amount not supplied.',
     N'Driver',NULL,NULL,NULL,
     N'Off day responsibility not specified. Expense amount is unknown.'),

    ('2026-11-19',2,N'Normal',600,N'Driver',700,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
    ('2026-11-20',2,N'Normal',600,N'Driver',500,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
    ('2026-11-21',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
    ('2026-11-22',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
    ('2026-11-23',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
    ('2026-11-24',2,N'Normal',600,N'Driver',500,NULL,NULL,NULL,NULL,NULL,NULL,NULL),

    ('2026-11-25',2,N'Driver License Seized',600,N'Driver',NULL,NULL,NULL,NULL,NULL,NULL,NULL,
     N'Driver license seized. No payment amount supplied; standard rent due applied under user rule.'),

    ('2026-11-26',2,N'Driver License Seized',600,N'Driver',NULL,NULL,NULL,NULL,NULL,NULL,NULL,
     N'Driver license seized. No payment amount supplied; standard rent due applied under user rule.'),

    ('2026-11-27',2,N'Driver License Seized',600,N'Driver',NULL,NULL,NULL,NULL,NULL,NULL,NULL,
     N'Driver license seized. No payment amount supplied; standard rent due applied under user rule.'),

    ('2026-11-28',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
    ('2026-11-29',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
    ('2026-11-30',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),

    -- December 2026
    ('2026-12-01',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL),

    ('2026-12-02',2,N'Normal',600,N'Driver',500,2500,
     N'Maintenance - motor wipers',N'Unknown',NULL,NULL,NULL,
     N'Expense payer and financial responsibility not specified.'),

    ('2026-12-03',2,N'Normal',600,N'Driver',600,NULL,NULL,NULL,NULL,NULL,NULL,NULL);

    INSERT INTO dbo.DriverDailyLogStaging
    (
        RecordDate, AgreementID, SourceStatus,
        RentDue, RentResponsibility, AmountPaid,
        ExpenseAmount, ExpenseDescription, ExpensePayer,
        DriverExpenseShare, CompanyExpenseShare,
        ReportedBalance, SourceNotes, ReviewStatus
    )
    SELECT
        r.RecordDate,
        r.AgreementID,
        r.SourceStatus,
        r.RentDue,
        r.RentResponsibility,
        r.AmountPaid,
        r.ExpenseAmount,
        r.ExpenseDescription,
        r.ExpensePayer,
        r.DriverExpenseShare,
        r.CompanyExpenseShare,
        r.ReportedBalance,
        r.SourceNotes,
        CASE
            WHEN r.SourceStatus = N'Not Reported'
              OR r.RentResponsibility = N'Unknown'
              OR r.ExpensePayer = N'Unknown'
              OR (r.ExpenseDescription IS NOT NULL AND r.ExpenseAmount IS NULL)
            THEN N'Needs Clarification'
            ELSE N'Pending'
        END
    FROM @Raw r
    WHERE NOT EXISTS
    (
        SELECT 1
        FROM dbo.DriverDailyLogStaging s
        WHERE s.RecordDate = r.RecordDate
    );

    DECLARE @InsertedRows INT = @@ROWCOUNT;

    COMMIT TRANSACTION;

    SELECT
        @InsertedRows AS NewlyInsertedRows,
        COUNT(*) AS TotalStagedDays
    FROM dbo.DriverDailyLogStaging;

    SELECT
        RecordDate,
        SourceStatus,
        RentDue,
        RentResponsibility,
        AmountPaid,
        ExpenseAmount,
        ExpenseDescription,
        ExpensePayer,
        DriverExpenseShare,
        CompanyExpenseShare,
        ReportedBalance,
        ReviewStatus
    FROM dbo.DriverDailyLogStaging
    ORDER BY RecordDate;

END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;

    THROW;
END CATCH;
GO