
CREATE TABLE DriverAssignments
(
    AssignmentID INT IDENTITY(1,1) PRIMARY KEY,

    VehicleID INT NOT NULL,
    DriverID INT NOT NULL,

    StartDateTime DATETIME2 NOT NULL,
    EndDateTime DATETIME2 NULL,

    CONSTRAINT FK_Assignments_Vehicles
        FOREIGN KEY (VehicleID)
        REFERENCES Vehicles(VehicleID),

    CONSTRAINT FK_Assignments_Drivers
        FOREIGN KEY (DriverID)
        REFERENCES Drivers(DriverID),

    CONSTRAINT CK_Assignment_Dates
        CHECK (
            EndDateTime IS NULL
            OR EndDateTime >= StartDateTime
        )
);
GO
