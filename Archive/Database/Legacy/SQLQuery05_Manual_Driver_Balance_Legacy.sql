
USE CarrrDB;
GO

-- 1. Create the manual driver balance ledger
IF OBJECT_ID('dbo.DriverManualTransactions', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.DriverManualTransactions
    (
        TransactionID INT IDENTITY(1,1) PRIMARY KEY,
        DriverID INT NOT NULL,
        TransactionDate DATE NOT NULL,
        TransactionType NVARCHAR(30) NOT NULL,
        Amount DECIMAL(10,2) NOT NULL,
        Reason NVARCHAR(200) NOT NULL,
        Notes NVARCHAR(1000) NULL,
        CreatedAt DATETIME2 NOT NULL
            CONSTRAINT DF_DriverManualTransactions_CreatedAt
            DEFAULT SYSDATETIME(),

        CONSTRAINT FK_DriverManualTransactions_Drivers
            FOREIGN KEY (DriverID)
            REFERENCES dbo.Drivers(DriverID),

        CONSTRAINT CK_DriverManualTransactions_Type
            CHECK (TransactionType IN
                (N'DriverOwesCompany', N'CompanyOwesDriver')),

        CONSTRAINT CK_DriverManualTransactions_Amount
            CHECK (Amount > 0)
    );
END;
GO

-- 2. Create a view for manual balances only
CREATE OR ALTER VIEW dbo.vw_DriverManualBalances
AS
SELECT
    d.DriverID,
    d.FullName,
    COALESCE(
        SUM(
            CASE
                WHEN t.TransactionType = N'DriverOwesCompany'
                    THEN t.Amount
                WHEN t.TransactionType = N'CompanyOwesDriver'
                    THEN -t.Amount
                ELSE 0
            END
        ), 0
    ) AS ManualBalance
FROM dbo.Drivers d
LEFT JOIN dbo.DriverManualTransactions t
    ON d.DriverID = t.DriverID
GROUP BY d.DriverID, d.FullName;
GO

-- 3. Verify
SELECT *
FROM dbo.vw_DriverManualBalances
ORDER BY FullName;

SELECT COUNT(*) AS ManualTransactionsCount
FROM dbo.DriverManualTransactions;
GO
