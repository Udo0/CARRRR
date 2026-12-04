
USE CarrrDB;
GO

CREATE TABLE RentalAgreements
(
    AgreementID INT IDENTITY(1,1) PRIMARY KEY,

    AssignmentID INT NOT NULL,

    DailyRent DECIMAL(10,2) NOT NULL,

    WeeklyOffDay NVARCHAR(10) NOT NULL,

    StartDate DATE NOT NULL,
    EndDate DATE NULL,

    Notes NVARCHAR(250) NULL,

    CONSTRAINT FK_RentalAgreements_Assignments
        FOREIGN KEY (AssignmentID)
        REFERENCES DriverAssignments(AssignmentID),

    CONSTRAINT CK_RentalAgreements_DailyRent
        CHECK (DailyRent > 0),

    CONSTRAINT CK_RentalAgreements_Dates
        CHECK (EndDate IS NULL OR EndDate >= StartDate),

    CONSTRAINT CK_RentalAgreements_OffDay
        CHECK (WeeklyOffDay IN
        (
            N'Saturday', N'Sunday', N'Monday',
            N'Tuesday', N'Wednesday', N'Thursday',
            N'Friday'
        ))
);
GO

CREATE UNIQUE INDEX UX_One_Active_RentalAgreement
ON RentalAgreements(AssignmentID)
WHERE EndDate IS NULL;
GO
