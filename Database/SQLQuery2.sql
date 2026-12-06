USE CarrrDB;
GO

IF OBJECT_ID('dbo.DriverRefunds', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.DriverRefunds
    (
        RefundID INT IDENTITY(1,1) PRIMARY KEY,
        DriverID INT NOT NULL,
        Amount DECIMAL(10,2) NOT NULL,
        RefundDateTime DATETIME2(7) NOT NULL,
        RefundMethod NVARCHAR(40) NULL,
        Notes NVARCHAR(500) NULL,

        CreatedAt DATETIME2(7) NOT NULL
            CONSTRAINT DF_DriverRefunds_CreatedAt
            DEFAULT SYSDATETIME(),

        CONSTRAINT FK_DriverRefunds_Drivers
            FOREIGN KEY (DriverID)
            REFERENCES dbo.Drivers(DriverID),

        CONSTRAINT CK_DriverRefunds_Amount
            CHECK (Amount > 0)
    );
END;
GO