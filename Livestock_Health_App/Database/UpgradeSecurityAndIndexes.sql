USE [Livestock_Health_DB];
GO

-- 1. MFA columns on dbo.Users
IF COL_LENGTH(N'dbo.Users', N'mfa_enabled') IS NULL
BEGIN
    ALTER TABLE dbo.Users
        ADD mfa_enabled BIT NOT NULL CONSTRAINT DF_Users_MfaEnabled DEFAULT (0) WITH VALUES;
END;
GO

IF COL_LENGTH(N'dbo.Users', N'mfa_secret') IS NULL
BEGIN
    ALTER TABLE dbo.Users
        ADD mfa_secret NVARCHAR(128) NULL;
END;
GO

IF COL_LENGTH(N'dbo.Users', N'mfa_recovery_codes_hash') IS NULL
BEGIN
    ALTER TABLE dbo.Users
        ADD mfa_recovery_codes_hash NVARCHAR(MAX) NULL;
END;
GO

-- 2. AuditLogs table for security oversight
IF OBJECT_ID(N'dbo.AuditLogs', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.AuditLogs (
        audit_ID    INT IDENTITY(1,1) NOT NULL,
        user_ID     INT NULL,
        user_email  NVARCHAR(100) NULL,
        action      NVARCHAR(80) NOT NULL,
        entity      NVARCHAR(120) NULL,
        ip_address  NVARCHAR(64) NULL,
        success     BIT NOT NULL CONSTRAINT DF_AuditLogs_Success DEFAULT (1),
        details     NVARCHAR(300) NULL,
        created_at  DATETIME2 NOT NULL CONSTRAINT DF_AuditLogs_CreatedAt DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT PK_AuditLogs PRIMARY KEY (audit_ID),
        CONSTRAINT FK_AuditLogs_Users FOREIGN KEY (user_ID) REFERENCES dbo.Users (user_ID) ON DELETE SET NULL
    );
END;
GO

-- 3. Non-clustered performance indexes on frequently filtered columns
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Farms_FarmerID' AND object_id = OBJECT_ID(N'dbo.Farms'))
    CREATE NONCLUSTERED INDEX IX_Farms_FarmerID ON dbo.Farms (farmer_ID) INCLUDE (farm_name, district);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Animals_FarmID' AND object_id = OBJECT_ID(N'dbo.Animals'))
    CREATE NONCLUSTERED INDEX IX_Animals_FarmID ON dbo.Animals (farm_ID, species) INCLUDE (tag_number);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Appointments_Vet_Status_Date' AND object_id = OBJECT_ID(N'dbo.Appointments'))
    CREATE NONCLUSTERED INDEX IX_Appointments_Vet_Status_Date ON dbo.Appointments (veterinarian_ID, status, appointment_date) INCLUDE (animal_ID, appointment_duration_minutes);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Appointments_AnimalID' AND object_id = OBJECT_ID(N'dbo.Appointments'))
    CREATE NONCLUSTERED INDEX IX_Appointments_AnimalID ON dbo.Appointments (animal_ID, status);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_HealthRecords_Animal_Vet' AND object_id = OBJECT_ID(N'dbo.HealthRecords'))
    CREATE NONCLUSTERED INDEX IX_HealthRecords_Animal_Vet ON dbo.HealthRecords (animal_ID, veterinarian_ID, record_date DESC);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Vaccinations_Animal_Due' AND object_id = OBJECT_ID(N'dbo.Vaccinations'))
    CREATE NONCLUSTERED INDEX IX_Vaccinations_Animal_Due ON dbo.Vaccinations (animal_ID, next_due_date) INCLUDE (vaccine_name, vaccination_date);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_AuditLogs_CreatedAt' AND object_id = OBJECT_ID(N'dbo.AuditLogs'))
    CREATE NONCLUSTERED INDEX IX_AuditLogs_CreatedAt ON dbo.AuditLogs (created_at DESC) INCLUDE (user_ID, action, success);
GO
