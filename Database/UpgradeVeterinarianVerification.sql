USE [Livestock_Health_DB];
GO

IF OBJECT_ID(N'dbo.Users', N'U') IS NULL
	THROW 50000, 'The dbo.Users table does not exist. Create the database schema first.', 1;
GO

IF COL_LENGTH(N'dbo.Users', N'is_verified') IS NULL
BEGIN
	ALTER TABLE dbo.Users
		ADD is_verified BIT NOT NULL
			CONSTRAINT DF_Users_IsVerified DEFAULT (0) WITH VALUES;
END;
GO
