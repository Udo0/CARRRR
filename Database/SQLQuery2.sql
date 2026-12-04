
CREATE UNIQUE INDEX UX_One_Active_Driver_Per_Vehicle
ON DriverAssignments(VehicleID)
WHERE EndDateTime IS NULL;
GO
