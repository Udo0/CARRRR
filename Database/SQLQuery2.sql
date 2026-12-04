
USE CarrrDB;
GO

CREATE TABLE DriverPayments
(
    PaymentID INT IDENTITY(1,1) PRIMARY KEY,

    DriverID INT NOT NULL,

    Amount DECIMAL(10,2) NOT NULL,

    PaymentMethod NVARCHAR(20) NOT NULL,

    PaymentDateTime DATETIME2 NOT NULL
        DEFAULT SYSDATETIME(),

    Notes NVARCHAR(250) NULL,

    CreatedAt DATETIME2 NOT NULL
        DEFAULT SYSDATETIME(),

    CONSTRAINT FK_DriverPayments_Drivers
        FOREIGN KEY (DriverID)
        REFERENCES Drivers(DriverID),

    CONSTRAINT CK_DriverPayments_Amount
        CHECK (Amount > 0),

    CONSTRAINT CK_DriverPayments_Method
        CHECK (PaymentMethod IN
        (
            N'Cash',
            N'InstaPay',
            N'Mobile Wallet'
        ))
);
GO
