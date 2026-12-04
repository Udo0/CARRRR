
USE CarrrDB;
GO

CREATE TABLE VehicleDailyRecords
(
    DailyRecordID INT IDENTITY(1,1) PRIMARY KEY,

    VehicleID INT NOT NULL,

    AgreementID INT NULL,

    RecordDate DATE NOT NULL,

    DayStatus NVARCHAR(20) NOT NULL,

    EarnedRent DECIMAL(10,2) NOT NULL DEFAULT 0,

    Notes NVARCHAR(250) NULL,

    CreatedAt DATETIME2 NOT NULL DEFAULT SYSDATETIME(),

    CONSTRAINT FK_DailyRecords_Vehicles
        FOREIGN KEY (VehicleID)
        REFERENCES Vehicles(VehicleID),

    CONSTRAINT FK_DailyRecords_Agreements
        FOREIGN KEY (AgreementID)
        REFERENCES RentalAgreements(AgreementID),

    CONSTRAINT UQ_VehicleDailyRecords_Date
        UNIQUE (VehicleID, RecordDate),

    CONSTRAINT CK_VehicleDailyRecords_Status
        CHECK (DayStatus IN
        (
            N'Working Day',
            N'Maintenance Day',
            N'Off Day'
        )),

    CONSTRAINT CK_VehicleDailyRecords_Rent
        CHECK (EarnedRent >= 0)
);
GO
