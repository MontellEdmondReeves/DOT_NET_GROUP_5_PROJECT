IF COL_LENGTH('dbo.Appointments', 'appointment_duration_minutes') IS NULL
BEGIN
	ALTER TABLE dbo.Appointments
		ADD appointment_duration_minutes INT NOT NULL
			CONSTRAINT DF_Appointments_DurationMinutes DEFAULT (60) WITH VALUES;
END;
GO

IF NOT EXISTS (
	SELECT 1
	FROM sys.check_constraints
	WHERE name = 'CK_Appointments_DurationMinutes'
	  AND parent_object_id = OBJECT_ID('dbo.Appointments'))
BEGIN
	ALTER TABLE dbo.Appointments
		ADD CONSTRAINT CK_Appointments_DurationMinutes
			CHECK (appointment_duration_minutes BETWEEN 15 AND 240);
END;
GO
