-- =====================================================================
-- Livestock_Health_DB - Complete Schema + Data Script (Version-Independent)
-- Run this single script in SQL Server Management Studio (SSMS) or sqlcmd
-- =====================================================================

USE [master];
GO

IF DB_ID(N'Livestock_Health_DB') IS NULL
    CREATE DATABASE [Livestock_Health_DB];
GO

USE [Livestock_Health_DB];
GO

IF OBJECT_ID(N'dbo.AuditLogs', N'U') IS NOT NULL DROP TABLE dbo.AuditLogs;
IF OBJECT_ID(N'dbo.Vaccinations', N'U') IS NOT NULL DROP TABLE dbo.Vaccinations;
IF OBJECT_ID(N'dbo.HealthRecords', N'U') IS NOT NULL DROP TABLE dbo.HealthRecords;
IF OBJECT_ID(N'dbo.Appointments', N'U') IS NOT NULL DROP TABLE dbo.Appointments;
IF OBJECT_ID(N'dbo.Animals', N'U') IS NOT NULL DROP TABLE dbo.Animals;
IF OBJECT_ID(N'dbo.Farms', N'U') IS NOT NULL DROP TABLE dbo.Farms;
IF OBJECT_ID(N'dbo.Users', N'U') IS NOT NULL DROP TABLE dbo.Users;
IF OBJECT_ID(N'dbo.Clinics', N'U') IS NOT NULL DROP TABLE dbo.Clinics;
GO

CREATE TABLE dbo.Clinics (
    clinic_ID      INT IDENTITY(1,1) NOT NULL,
    clinic_name    NVARCHAR(100) NOT NULL,
    district       NVARCHAR(100) NOT NULL,
    sector         NVARCHAR(100) NOT NULL,
    cell           NVARCHAR(100) NOT NULL,
    village        NVARCHAR(100) NOT NULL,
    CONSTRAINT PK_Clinics PRIMARY KEY (clinic_ID)
);
GO

CREATE TABLE dbo.Users (
    user_ID                  INT IDENTITY(1,1) NOT NULL,
    full_name                NVARCHAR(100) NOT NULL,
    email                    NVARCHAR(100) NOT NULL,
    phone                    NVARCHAR(20)  NULL,
    passwordHash             NVARCHAR(255) NOT NULL,
    role                     NVARCHAR(20)  NOT NULL,
    clinic_ID                INT NULL,
    is_verified              BIT NOT NULL CONSTRAINT DF_Users_IsVerified DEFAULT (0),
    mfa_enabled              BIT NOT NULL CONSTRAINT DF_Users_MfaEnabled DEFAULT (0),
    mfa_secret               NVARCHAR(128) NULL,
    mfa_recovery_codes_hash  NVARCHAR(MAX) NULL,
    CONSTRAINT PK_Users PRIMARY KEY (user_ID),
    CONSTRAINT UQ_Users_Email UNIQUE (email),
    CONSTRAINT FK_Users_Clinics FOREIGN KEY (clinic_ID) REFERENCES dbo.Clinics (clinic_ID),
    CONSTRAINT CK_Users_Role CHECK (role IN ('Farmer', 'Veterinarian', 'Admin'))
);
GO

CREATE TABLE dbo.Farms (
    farm_ID    INT IDENTITY(1,1) NOT NULL,
    farmer_ID  INT NOT NULL,
    farm_name  NVARCHAR(100) NOT NULL,
    district   NVARCHAR(100) NOT NULL,
    sector     NVARCHAR(100) NOT NULL,
    cell       NVARCHAR(100) NOT NULL,
    village    NVARCHAR(100) NOT NULL,
    CONSTRAINT PK_Farms PRIMARY KEY (farm_ID),
    CONSTRAINT FK_Farms_Users FOREIGN KEY (farmer_ID) REFERENCES dbo.Users (user_ID)
);
GO

CREATE TABLE dbo.Animals (
    animal_ID     INT IDENTITY(1,1) NOT NULL,
    farm_ID       INT NOT NULL,
    species       NVARCHAR(50) NOT NULL,
    tag_number    NVARCHAR(50) NOT NULL,
    breed         NVARCHAR(50) NULL,
    sex           NVARCHAR(10) NULL,
    date_of_birth DATE NULL,
    CONSTRAINT PK_Animals PRIMARY KEY (animal_ID),
    CONSTRAINT UQ_Animals_TagNumber UNIQUE (tag_number),
    CONSTRAINT FK_Animals_Farms FOREIGN KEY (farm_ID) REFERENCES dbo.Farms (farm_ID)
);
GO

CREATE TABLE dbo.Appointments (
    appointment_ID               INT IDENTITY(1,1) NOT NULL,
    animal_ID                    INT NOT NULL,
    veterinarian_ID              INT NOT NULL,
    appointment_date             DATETIME NOT NULL,
    appointment_duration_minutes INT NOT NULL CONSTRAINT DF_Appointments_DurationMinutes DEFAULT (60),
    status                       NVARCHAR(20) NOT NULL CONSTRAINT DF_Appointments_Status DEFAULT 'Pending',
    detail                       NVARCHAR(500) NULL,
    CONSTRAINT PK_Appointments PRIMARY KEY (appointment_ID),
    CONSTRAINT FK_Appointments_Animals FOREIGN KEY (animal_ID) REFERENCES dbo.Animals (animal_ID),
    CONSTRAINT FK_Appointments_Users FOREIGN KEY (veterinarian_ID) REFERENCES dbo.Users (user_ID),
    CONSTRAINT CK_Appointments_DurationMinutes CHECK (appointment_duration_minutes BETWEEN 15 AND 240)
);
GO

CREATE TABLE dbo.HealthRecords (
    record_ID            INT IDENTITY(1,1) NOT NULL,
    animal_ID            INT NOT NULL,
    veterinarian_ID      INT NULL,
    diagnosis            NVARCHAR(200) NULL,
    treatment            NVARCHAR(200) NULL,
    record_date          DATETIME NOT NULL CONSTRAINT DF_HealthRecords_Date DEFAULT GETDATE(),
    reported_by_user_ID  INT NOT NULL,
    case_status          NVARCHAR(50) NULL,
    description          NVARCHAR(500) NULL,
    CONSTRAINT PK_HealthRecords PRIMARY KEY (record_ID),
    CONSTRAINT FK_HealthRecords_Animals FOREIGN KEY (animal_ID) REFERENCES dbo.Animals (animal_ID),
    CONSTRAINT FK_HealthRecords_Vet FOREIGN KEY (veterinarian_ID) REFERENCES dbo.Users (user_ID),
    CONSTRAINT FK_HealthRecords_ReportedBy FOREIGN KEY (reported_by_user_ID) REFERENCES dbo.Users (user_ID)
);
GO

CREATE TABLE dbo.Vaccinations (
    vaccination_ID    INT IDENTITY(1,1) NOT NULL,
    animal_ID         INT NOT NULL,
    vaccine_name      NVARCHAR(100) NOT NULL,
    vaccination_date  DATE NOT NULL,
    next_due_date     DATE NULL,
    CONSTRAINT PK_Vaccinations PRIMARY KEY (vaccination_ID),
    CONSTRAINT FK_Vaccinations_Animals FOREIGN KEY (animal_ID) REFERENCES dbo.Animals (animal_ID)
);
GO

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
GO

CREATE NONCLUSTERED INDEX IX_Farms_FarmerID ON dbo.Farms (farmer_ID) INCLUDE (farm_name, district);
CREATE NONCLUSTERED INDEX IX_Animals_FarmID ON dbo.Animals (farm_ID, species) INCLUDE (tag_number);
CREATE NONCLUSTERED INDEX IX_Appointments_Vet_Status_Date ON dbo.Appointments (veterinarian_ID, status, appointment_date) INCLUDE (animal_ID, appointment_duration_minutes);
CREATE NONCLUSTERED INDEX IX_Appointments_AnimalID ON dbo.Appointments (animal_ID, status);
CREATE NONCLUSTERED INDEX IX_HealthRecords_Animal_Vet ON dbo.HealthRecords (animal_ID, veterinarian_ID, record_date DESC);
CREATE NONCLUSTERED INDEX IX_Vaccinations_Animal_Due ON dbo.Vaccinations (animal_ID, next_due_date) INCLUDE (vaccine_name, vaccination_date);
CREATE NONCLUSTERED INDEX IX_AuditLogs_CreatedAt ON dbo.AuditLogs (created_at DESC) INCLUDE (user_ID, action, success);
GO
-- Data for dbo.Clinics
SET IDENTITY_INSERT dbo.[Clinics] ON;
INSERT INTO dbo.[Clinics] ([clinic_ID], [clinic_name], [district], [sector], [cell], [village]) VALUES (1, N'Kigali Vet Clinic', N'Gasabo', N'Remera', N'Rukiri', N'Rukiri I');
INSERT INTO dbo.[Clinics] ([clinic_ID], [clinic_name], [district], [sector], [cell], [village]) VALUES (2, N'Huye Animal Health Center', N'Huye', N'Ngoma', N'Butare', N'Matyazo');
INSERT INTO dbo.[Clinics] ([clinic_ID], [clinic_name], [district], [sector], [cell], [village]) VALUES (3, N'Musanze Vet Services', N'Musanze', N'Muhoza', N'Ruhengeri', N'Kabeza');
INSERT INTO dbo.[Clinics] ([clinic_ID], [clinic_name], [district], [sector], [cell], [village]) VALUES (4, N'Rubavu Livestock Clinic', N'Rubavu', N'Gisenyi', N'Nengo', N'Bikore');
INSERT INTO dbo.[Clinics] ([clinic_ID], [clinic_name], [district], [sector], [cell], [village]) VALUES (5, N'Nyagatare Vet Clinic', N'Nyagatare', N'Nyagatare', N'Barija', N'Ryabega');
INSERT INTO dbo.[Clinics] ([clinic_ID], [clinic_name], [district], [sector], [cell], [village]) VALUES (6, N'Musanze Veterinary Clinic', N'Musanze', N'Muhoza', N'Ruhengeri', N'Kabeza');
INSERT INTO dbo.[Clinics] ([clinic_ID], [clinic_name], [district], [sector], [cell], [village]) VALUES (7, N'Volcanoes Animal Health Centre', N'Musanze', N'Cyuve', N'Gacaca', N'Nyabisindu');
INSERT INTO dbo.[Clinics] ([clinic_ID], [clinic_name], [district], [sector], [cell], [village]) VALUES (8, N'Rwamagana Animal Care', N'Rwamagana', N'Kigabiro', N'Bwiza', N'Kabare');
INSERT INTO dbo.[Clinics] ([clinic_ID], [clinic_name], [district], [sector], [cell], [village]) VALUES (9, N'Kigali Livestock Clinic', N'Gasabo', N'Kacyiru', N'Kamatamu', N'Kajevuba');
INSERT INTO dbo.[Clinics] ([clinic_ID], [clinic_name], [district], [sector], [cell], [village]) VALUES (10, N'Huye Veterinary Services', N'Huye', N'Ngoma', N'Butare', N'Matyazo');
SET IDENTITY_INSERT dbo.[Clinics] OFF;
GO

-- Data for dbo.Users
SET IDENTITY_INSERT dbo.[Users] ON;
INSERT INTO dbo.[Users] ([user_ID], [full_name], [email], [phone], [passwordHash], [role], [clinic_ID], [is_verified], [mfa_enabled], [mfa_secret], [mfa_recovery_codes_hash]) VALUES (2, N'ok', N'Inde@gmail.com', N'+250788889390', N'$2a$11$iiaOVs6U0VoeKNJPFqftWOvzDrrPjeN5LP.RYGF6CM3oyqRb9DECi', N'Farmer', NULL, 0, 0, NULL, NULL);
INSERT INTO dbo.[Users] ([user_ID], [full_name], [email], [phone], [passwordHash], [role], [clinic_ID], [is_verified], [mfa_enabled], [mfa_secret], [mfa_recovery_codes_hash]) VALUES (4, N'bv', N'Ie@gmail.com', N'+2507887390', N'$2a$11$H2e7pTi8DW/ic1WIy6fUmeP66J0etCa/v90fbaUc1jx3vO6touNCW', N'Veterinarian', 1, 1, 0, NULL, NULL);
INSERT INTO dbo.[Users] ([user_ID], [full_name], [email], [phone], [passwordHash], [role], [clinic_ID], [is_verified], [mfa_enabled], [mfa_secret], [mfa_recovery_codes_hash]) VALUES (5, N'hg', N'In@gmail.com', N'+25078544443', N'$2a$11$lyFEpPNKzT30PSuDK.vp1.n0CjcpqtEygRqaSzU9K8khgDWMzMSuS', N'Farmer', NULL, 0, 0, NULL, NULL);
INSERT INTO dbo.[Users] ([user_ID], [full_name], [email], [phone], [passwordHash], [role], [clinic_ID], [is_verified], [mfa_enabled], [mfa_secret], [mfa_recovery_codes_hash]) VALUES (7, N'gael', N'ga@gmail.com', N'07844483838', N'$2a$11$eSB5hBUfpPh0hYChmQ0.eOgZU8OES6hfwWm8.Fxp49ZCP/jOVOHtO', N'Farmer', NULL, 0, 0, NULL, NULL);
INSERT INTO dbo.[Users] ([user_ID], [full_name], [email], [phone], [passwordHash], [role], [clinic_ID], [is_verified], [mfa_enabled], [mfa_secret], [mfa_recovery_codes_hash]) VALUES (9, N'loic', N'lo@gmail.com', N'07844838388', N'$2a$11$0MpplUfNLDUYo8Wh0F7yZ.BDhUlJQnn1OoLzrDvigE1.AKAyAyX46', N'Veterinarian', 3, 1, 0, NULL, NULL);
INSERT INTO dbo.[Users] ([user_ID], [full_name], [email], [phone], [passwordHash], [role], [clinic_ID], [is_verified], [mfa_enabled], [mfa_secret], [mfa_recovery_codes_hash]) VALUES (10, N'System Admin', N'admin@livestock.com', N'0780000000', N'$2a$11$M8KgRxjX8JpAmtZnIu3oSeTAc77l2Go1SEOlz65H0DIJ.pyy40aQS', N'Admin', NULL, 1, 0, NULL, NULL);
INSERT INTO dbo.[Users] ([user_ID], [full_name], [email], [phone], [passwordHash], [role], [clinic_ID], [is_verified], [mfa_enabled], [mfa_secret], [mfa_recovery_codes_hash]) VALUES (11, N'John Coltrane', N'john@example.com', N'+1234567890', N'$2a$11$KC8C.UX1.fAghMNaT9Sz3ej0SPeMk5XAW7CY13ojgI/YI9kFs9jYe', N'Admin', NULL, 0, 0, NULL, NULL);
INSERT INTO dbo.[Users] ([user_ID], [full_name], [email], [phone], [passwordHash], [role], [clinic_ID], [is_verified], [mfa_enabled], [mfa_secret], [mfa_recovery_codes_hash]) VALUES (12, N'Mary Curry', N'mary@example.com', N'+1987654321', N'$2a$11$KC8C.UX1.fAghMNaT9Sz3ej0SPeMk5XAW7CY13ojgI/YI9kFs9jYe', N'Veterinarian', 6, 1, 0, NULL, NULL);
INSERT INTO dbo.[Users] ([user_ID], [full_name], [email], [phone], [passwordHash], [role], [clinic_ID], [is_verified], [mfa_enabled], [mfa_secret], [mfa_recovery_codes_hash]) VALUES (13, N'Mitch', N'mitch@example.com', N'+1999444333', N'$2a$11$KC8C.UX1.fAghMNaT9Sz3ej0SPeMk5XAW7CY13ojgI/YI9kFs9jYe', N'Veterinarian', 9, 1, 0, NULL, NULL);
INSERT INTO dbo.[Users] ([user_ID], [full_name], [email], [phone], [passwordHash], [role], [clinic_ID], [is_verified], [mfa_enabled], [mfa_secret], [mfa_recovery_codes_hash]) VALUES (14, N'Susan', N'susan@example.com', N'+1999333444', N'$2a$11$KC8C.UX1.fAghMNaT9Sz3ej0SPeMk5XAW7CY13ojgI/YI9kFs9jYe', N'Farmer', NULL, 0, 0, NULL, NULL);
INSERT INTO dbo.[Users] ([user_ID], [full_name], [email], [phone], [passwordHash], [role], [clinic_ID], [is_verified], [mfa_enabled], [mfa_secret], [mfa_recovery_codes_hash]) VALUES (15, N'Bob', N'bob@example.com', N'+1999222444', N'$2a$11$KC8C.UX1.fAghMNaT9Sz3ej0SPeMk5XAW7CY13ojgI/YI9kFs9jYe', N'Farmer', NULL, 0, 0, NULL, NULL);
INSERT INTO dbo.[Users] ([user_ID], [full_name], [email], [phone], [passwordHash], [role], [clinic_ID], [is_verified], [mfa_enabled], [mfa_secret], [mfa_recovery_codes_hash]) VALUES (16, N'Bill', N'bill@example.com', N'+1999222333', N'$2a$11$KC8C.UX1.fAghMNaT9Sz3ej0SPeMk5XAW7CY13ojgI/YI9kFs9jYe', N'Veterinarian', 7, 0, 0, NULL, NULL);
INSERT INTO dbo.[Users] ([user_ID], [full_name], [email], [phone], [passwordHash], [role], [clinic_ID], [is_verified], [mfa_enabled], [mfa_secret], [mfa_recovery_codes_hash]) VALUES (17, N'Foster', N'Foster@example.com', N'+11111155666', N'$2a$11$KC8C.UX1.fAghMNaT9Sz3ej0SPeMk5XAW7CY13ojgI/YI9kFs9jYe', N'Veterinarian', 8, 0, 0, NULL, NULL);
INSERT INTO dbo.[Users] ([user_ID], [full_name], [email], [phone], [passwordHash], [role], [clinic_ID], [is_verified], [mfa_enabled], [mfa_secret], [mfa_recovery_codes_hash]) VALUES (18, N'Nathan', N'nathan@example.com', N'+12222233444', N'$2a$11$KC8C.UX1.fAghMNaT9Sz3ej0SPeMk5XAW7CY13ojgI/YI9kFs9jYe', N'Veterinarian', 10, 1, 0, NULL, NULL);
INSERT INTO dbo.[Users] ([user_ID], [full_name], [email], [phone], [passwordHash], [role], [clinic_ID], [is_verified], [mfa_enabled], [mfa_secret], [mfa_recovery_codes_hash]) VALUES (19, N'Admin', N'admin@example.com', N'+1223334444', N'$2a$11$KC8C.UX1.fAghMNaT9Sz3ej0SPeMk5XAW7CY13ojgI/YI9kFs9jYe', N'Admin', NULL, 0, 0, NULL, NULL);
INSERT INTO dbo.[Users] ([user_ID], [full_name], [email], [phone], [passwordHash], [role], [clinic_ID], [is_verified], [mfa_enabled], [mfa_secret], [mfa_recovery_codes_hash]) VALUES (20, N'cyuzuzo alice', N'cyu@gmail.com', N'0785554454', N'$2a$11$EotkS1Xwp/oz4IIYuLT.AuYwXdmJmMfJO0JYxjGWLL7GuzHk7GEIa', N'Farmer', NULL, 0, 0, NULL, NULL);
INSERT INTO dbo.[Users] ([user_ID], [full_name], [email], [phone], [passwordHash], [role], [clinic_ID], [is_verified], [mfa_enabled], [mfa_secret], [mfa_recovery_codes_hash]) VALUES (21, N'liza', N'liza@gmail.com', N'0783567285', N'$2a$11$9IWb5jiDyf6n9EYKtkhiRuxDVVt7IcRIHpJu1ZHYhwhe7pRWEhdyO', N'Veterinarian', 9, 1, 1, N'TOMJA42JRHLL5KUFTQZEWDC2DADX4JDD', N'["$2a$11$3EsDdCSmS1d/2ouI6Esc.OawduABblRUqMtGqXxt07cQLltChUvda","$2a$11$C0TRid4GYUan1nONvDdXtOf3f8iIA5YrS8hL857sY1POBeB9lLQu.","$2a$11$EBcoXqP3A2eGgInMOj6GXu3RqvDdOuJdNnvUXv3M4to9QlP6e2yR.","$2a$11$eWJ0wWvD2vqjptXtgqpitu7yS2WbH2POVVugvPzLXUvyUXXkA7hEy","$2a$11$WPVPvOVxpaPjfC0qFVRS7upXb2rVbnEPGaBxJHj7brVe3SYbzynEa","$2a$11$a2/d42R6eAhrVJm81I8zBex7IbeG5HlKA4qRg3UPtdK6pU5XIaQGu","$2a$11$oRbZOfMr3LFGQEQ8LYTFSOLBcisw0RgKK3uYX2gFf4NpNUCu0tuJu","$2a$11$jXTo60xjTUJcGKlIlSRgn.7osXoQT73OrXoLjzRQBFixQO37xrfYG"]');
INSERT INTO dbo.[Users] ([user_ID], [full_name], [email], [phone], [passwordHash], [role], [clinic_ID], [is_verified], [mfa_enabled], [mfa_secret], [mfa_recovery_codes_hash]) VALUES (22, N'lucy', N'lucyadmin@gmail.com', N'0756473745', N'$2a$11$k9rAoFDWZHMtOeCpE8frHu6tqLxY4CgZiGtC84VO0.LP9jwGz1mkm', N'Admin', NULL, 0, 1, N'UFDCKZLJDT7J5UV55KJDVZNWFJXZFCXR', N'["$2a$11$30Uleiai90JBNK2rxT88.eVe5O2p.j.jAkLxZ0/TtcePErcYFMQRO","$2a$11$H6VmniWMQ0UVOZHbc0JpSuYN86bQwqRhb8wIEggtOivborqQPsSNC","$2a$11$BPA.HFygFYQPiCq8NVNBLeyXQOr.IkT9FJ86/TdORJzAbzqFWeW52","$2a$11$SLaYMMwRxBlNqPm.OC4rd.eQ7wtUil4PNRhAN8CTGikn7aWC.pm5W","$2a$11$k.kvG9mBXl9bDC0EgNN1b.VxXRdLKyAYZy3rxLYXz/Uq/yy1pj1zS","$2a$11$vhz/wfAgK9dHIxrYh1T6wu07CfNTYb6YlpmCPKFNXQ2rX1oikmbOy","$2a$11$dljADlr6QZRhbMcXlxAOk.TBleTSnzwHjlZxOfvHlQ49rhZtIqCyG","$2a$11$aKHJzOLquZrcffEVeSFYKuGX2sN2.o8YBYMBDPTc0f1crpPzXN20q"]');
SET IDENTITY_INSERT dbo.[Users] OFF;
GO

-- Data for dbo.Farms
SET IDENTITY_INSERT dbo.[Farms] ON;
INSERT INTO dbo.[Farms] ([farm_ID], [farmer_ID], [farm_name], [district], [sector], [cell], [village]) VALUES (1, 2, N'kacyiru farm', N'kigali', N'kacyoru', N'kamuhire', N'umudugudu');
INSERT INTO dbo.[Farms] ([farm_ID], [farmer_ID], [farm_name], [district], [sector], [cell], [village]) VALUES (2, 7, N'jjk farm', N'gasabo', N'kacyiru', N'kammmm', N'bammm');
INSERT INTO dbo.[Farms] ([farm_ID], [farmer_ID], [farm_name], [district], [sector], [cell], [village]) VALUES (3, 7, N'ssk farm', N'gasabo', N'kimironko', N'kayibura', N'bamurenge');
INSERT INTO dbo.[Farms] ([farm_ID], [farmer_ID], [farm_name], [district], [sector], [cell], [village]) VALUES (4, 14, N'Susan Dairy Farm', N'Musanze', N'Muhoza', N'Ruhengeri', N'Kabeza');
INSERT INTO dbo.[Farms] ([farm_ID], [farmer_ID], [farm_name], [district], [sector], [cell], [village]) VALUES (5, 14, N'Susan Hillside Farm', N'Musanze', N'Cyuve', N'Gacaca', N'Nyabisindu');
INSERT INTO dbo.[Farms] ([farm_ID], [farmer_ID], [farm_name], [district], [sector], [cell], [village]) VALUES (6, 15, N'Bob Mixed Farm', N'Rwamagana', N'Kigabiro', N'Bwiza', N'Kabare');
INSERT INTO dbo.[Farms] ([farm_ID], [farmer_ID], [farm_name], [district], [sector], [cell], [village]) VALUES (7, 15, N'Bob Poultry Farm', N'Rwamagana', N'Muhazi', N'Nyarusange', N'Rugende');
INSERT INTO dbo.[Farms] ([farm_ID], [farmer_ID], [farm_name], [district], [sector], [cell], [village]) VALUES (8, 20, N'cyu farm', N'gasabo', N'kacyiru', N'cyyyyyy', N'cyyyyy');
SET IDENTITY_INSERT dbo.[Farms] OFF;
GO

-- Data for dbo.Animals
SET IDENTITY_INSERT dbo.[Animals] ON;
INSERT INTO dbo.[Animals] ([animal_ID], [farm_ID], [species], [tag_number], [breed], [sex], [date_of_birth]) VALUES (1, 1, N'Cattle', N'111', N'pol', N'Male', '2026-11-02');
INSERT INTO dbo.[Animals] ([animal_ID], [farm_ID], [species], [tag_number], [breed], [sex], [date_of_birth]) VALUES (2, 2, N'Pig', N'011', N'pol', N'Male', '2026-11-03');
INSERT INTO dbo.[Animals] ([animal_ID], [farm_ID], [species], [tag_number], [breed], [sex], [date_of_birth]) VALUES (3, 2, N'Goat', N'112', N'white', N'Female', '2025-12-10');
INSERT INTO dbo.[Animals] ([animal_ID], [farm_ID], [species], [tag_number], [breed], [sex], [date_of_birth]) VALUES (4, 4, N'Cattle', N'RW-SUS-001', N'Friesian', N'Female', '2021-03-14');
INSERT INTO dbo.[Animals] ([animal_ID], [farm_ID], [species], [tag_number], [breed], [sex], [date_of_birth]) VALUES (5, 4, N'Cattle', N'RW-SUS-002', N'Friesian', N'Female', '2022-07-02');
INSERT INTO dbo.[Animals] ([animal_ID], [farm_ID], [species], [tag_number], [breed], [sex], [date_of_birth]) VALUES (6, 4, N'Cattle', N'RW-SUS-003', N'Jersey', N'Female', '2020-11-20');
INSERT INTO dbo.[Animals] ([animal_ID], [farm_ID], [species], [tag_number], [breed], [sex], [date_of_birth]) VALUES (7, 4, N'Cattle', N'RW-SUS-004', N'Ankole', N'Male', '2023-01-09');
INSERT INTO dbo.[Animals] ([animal_ID], [farm_ID], [species], [tag_number], [breed], [sex], [date_of_birth]) VALUES (8, 4, N'Cattle', N'RW-SUS-005', N'Friesian', N'Male', '2024-04-25');
INSERT INTO dbo.[Animals] ([animal_ID], [farm_ID], [species], [tag_number], [breed], [sex], [date_of_birth]) VALUES (9, 5, N'Goat', N'RW-SUS-006', N'Galla', N'Female', '2023-05-18');
INSERT INTO dbo.[Animals] ([animal_ID], [farm_ID], [species], [tag_number], [breed], [sex], [date_of_birth]) VALUES (10, 5, N'Goat', N'RW-SUS-007', N'Galla', N'Male', '2023-09-30');
INSERT INTO dbo.[Animals] ([animal_ID], [farm_ID], [species], [tag_number], [breed], [sex], [date_of_birth]) VALUES (11, 5, N'Goat', N'RW-SUS-008', N'Small East African', N'Female', '2024-02-11');
INSERT INTO dbo.[Animals] ([animal_ID], [farm_ID], [species], [tag_number], [breed], [sex], [date_of_birth]) VALUES (12, 5, N'Sheep', N'RW-SUS-009', N'Red Maasai', N'Female', '2022-12-05');
INSERT INTO dbo.[Animals] ([animal_ID], [farm_ID], [species], [tag_number], [breed], [sex], [date_of_birth]) VALUES (13, 5, N'Sheep', N'RW-SUS-010', N'Red Maasai', N'Male', '2023-06-21');
INSERT INTO dbo.[Animals] ([animal_ID], [farm_ID], [species], [tag_number], [breed], [sex], [date_of_birth]) VALUES (14, 6, N'Cattle', N'RW-BOB-001', N'Ankole', N'Female', '2019-08-16');
INSERT INTO dbo.[Animals] ([animal_ID], [farm_ID], [species], [tag_number], [breed], [sex], [date_of_birth]) VALUES (15, 6, N'Cattle', N'RW-BOB-002', N'Ankole', N'Male', '2021-10-03');
INSERT INTO dbo.[Animals] ([animal_ID], [farm_ID], [species], [tag_number], [breed], [sex], [date_of_birth]) VALUES (16, 6, N'Cattle', N'RW-BOB-003', N'Friesian', N'Female', '2022-02-27');
INSERT INTO dbo.[Animals] ([animal_ID], [farm_ID], [species], [tag_number], [breed], [sex], [date_of_birth]) VALUES (17, 6, N'Pig', N'RW-BOB-004', N'Large White', N'Female', '2024-01-15');
INSERT INTO dbo.[Animals] ([animal_ID], [farm_ID], [species], [tag_number], [breed], [sex], [date_of_birth]) VALUES (18, 6, N'Pig', N'RW-BOB-005', N'Landrace', N'Male', '2024-03-08');
INSERT INTO dbo.[Animals] ([animal_ID], [farm_ID], [species], [tag_number], [breed], [sex], [date_of_birth]) VALUES (19, 6, N'Pig', N'RW-BOB-006', N'Large White', N'Female', '2024-03-08');
INSERT INTO dbo.[Animals] ([animal_ID], [farm_ID], [species], [tag_number], [breed], [sex], [date_of_birth]) VALUES (20, 7, N'Poultry', N'RW-BOB-007', N'Broiler', N'Male', '2025-08-20');
INSERT INTO dbo.[Animals] ([animal_ID], [farm_ID], [species], [tag_number], [breed], [sex], [date_of_birth]) VALUES (21, 7, N'Poultry', N'RW-BOB-008', N'Layer', N'Female', '2025-05-12');
INSERT INTO dbo.[Animals] ([animal_ID], [farm_ID], [species], [tag_number], [breed], [sex], [date_of_birth]) VALUES (22, 7, N'Poultry', N'RW-BOB-009', N'Layer', N'Female', '2025-05-12');
INSERT INTO dbo.[Animals] ([animal_ID], [farm_ID], [species], [tag_number], [breed], [sex], [date_of_birth]) VALUES (23, 7, N'Poultry', N'RW-BOB-010', N'Local Kuroiler', N'Male', '2025-06-30');
INSERT INTO dbo.[Animals] ([animal_ID], [farm_ID], [species], [tag_number], [breed], [sex], [date_of_birth]) VALUES (24, 8, N'Pig', N'a11', N'white', N'Male', '2026-10-05');
SET IDENTITY_INSERT dbo.[Animals] OFF;
GO

-- Data for dbo.Appointments
SET IDENTITY_INSERT dbo.[Appointments] ON;
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (1, 4, 12, '2026-12-02 09:00:00.000', 60, N'Pending', N'Cow is not eating and has a fever');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (2, 9, 12, '2026-12-04 14:00:00.000', 60, N'Accepted', N'Routine check-up for the goat herd');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (3, 20, 13, '2026-12-06 15:00:00.000', 60, N'Rejected', N'Coughing in the poultry flock');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (4, 6, 16, '2026-11-27 10:00:00.000', 60, N'Completed', N'Limping on the back left leg');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (5, 14, 17, '2026-12-01 11:00:00.000', 60, N'Pending', N'Swollen udder');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (6, 17, 17, '2026-11-29 08:00:00.000', 60, N'Pending', N'Sow stopped eating (date already passed)');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (7, 1, 4, '2026-12-01 09:30:00.000', 60, N'Pending', N'Swollen udder and reduced milk yield');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (8, 2, 4, '2026-12-02 10:30:00.000', 60, N'Pending', N'Deworming and general check-up');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (9, 3, 4, '2026-12-03 11:30:00.000', 60, N'Pending', N'Coughing and nasal discharge');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (10, 4, 4, '2026-12-04 12:30:00.000', 60, N'Pending', N'Swollen udder and reduced milk yield');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (11, 5, 4, '2026-12-05 13:30:00.000', 60, N'Pending', N'Limping on one leg');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (12, 6, 4, '2026-12-06 14:30:00.000', 60, N'Pending', N'Cow is not eating and has a fever');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (13, 7, 4, '2026-12-07 15:30:00.000', 60, N'Pending', N'Swollen udder and reduced milk yield');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (14, 8, 4, '2026-12-08 08:30:00.000', 60, N'Pending', N'Limping on one leg');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (15, 9, 4, '2026-12-09 09:30:00.000', 60, N'Pending', N'Coughing and nasal discharge');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (16, 10, 4, '2026-12-10 10:30:00.000', 60, N'Pending', N'Diarrhoea for two days');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (17, 3, 9, '2026-12-01 09:00:00.000', 60, N'Pending', N'Diarrhoea for two days');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (18, 4, 9, '2026-12-02 10:00:00.000', 60, N'Pending', N'Limping on one leg');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (19, 5, 9, '2026-12-03 11:00:00.000', 60, N'Pending', N'Cow is not eating and has a fever');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (20, 6, 9, '2026-12-04 12:00:00.000', 60, N'Pending', N'Swollen udder and reduced milk yield');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (21, 7, 9, '2026-12-05 13:00:00.000', 60, N'Pending', N'Limping on one leg');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (22, 8, 9, '2026-12-06 14:00:00.000', 60, N'Pending', N'Cow is not eating and has a fever');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (23, 9, 9, '2026-12-07 15:00:00.000', 60, N'Pending', N'Diarrhoea for two days');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (24, 10, 9, '2026-12-08 08:00:00.000', 60, N'Pending', N'Routine health check-up');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (25, 11, 9, '2026-12-09 09:00:00.000', 60, N'Pending', N'Coughing and nasal discharge');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (26, 12, 9, '2026-12-10 10:00:00.000', 60, N'Pending', N'Skin lesions and scratching');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (27, 5, 12, '2026-12-01 09:30:00.000', 60, N'Pending', N'Swollen udder and reduced milk yield');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (28, 6, 12, '2026-12-02 10:30:00.000', 60, N'Pending', N'Limping on one leg');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (29, 7, 12, '2026-12-03 11:30:00.000', 60, N'Pending', N'Cow is not eating and has a fever');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (30, 8, 12, '2026-12-04 12:30:00.000', 60, N'Pending', N'Swollen udder and reduced milk yield');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (31, 9, 12, '2026-12-05 13:30:00.000', 60, N'Pending', N'Routine health check-up');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (32, 10, 12, '2026-12-06 14:30:00.000', 60, N'Pending', N'Coughing and nasal discharge');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (33, 11, 12, '2026-12-07 15:30:00.000', 60, N'Pending', N'Diarrhoea for two days');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (34, 12, 12, '2026-12-08 08:30:00.000', 60, N'Pending', N'Routine health check-up');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (35, 13, 12, '2026-12-09 09:30:00.000', 60, N'Pending', N'Weight loss despite normal feeding');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (36, 14, 12, '2026-12-10 10:30:00.000', 60, N'Pending', N'Swollen udder and reduced milk yield');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (37, 7, 13, '2026-12-01 09:00:00.000', 60, N'Pending', N'Swollen udder and reduced milk yield');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (38, 8, 13, '2026-12-02 10:00:00.000', 60, N'Pending', N'Limping on one leg');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (39, 9, 13, '2026-12-03 11:00:00.000', 60, N'Pending', N'Coughing and nasal discharge');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (40, 10, 13, '2026-12-04 12:00:00.000', 60, N'Pending', N'Diarrhoea for two days');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (41, 11, 13, '2026-12-05 13:00:00.000', 60, N'Pending', N'Routine health check-up');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (42, 12, 13, '2026-12-06 14:00:00.000', 60, N'Pending', N'Weight loss despite normal feeding');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (43, 13, 13, '2026-12-07 15:00:00.000', 60, N'Pending', N'Skin lesions and scratching');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (44, 14, 13, '2026-12-08 08:00:00.000', 60, N'Pending', N'Limping on one leg');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (45, 15, 13, '2026-12-09 09:00:00.000', 60, N'Pending', N'Cow is not eating and has a fever');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (46, 16, 13, '2026-12-10 10:00:00.000', 60, N'Pending', N'Swollen udder and reduced milk yield');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (47, 9, 16, '2026-12-01 09:30:00.000', 60, N'Pending', N'Diarrhoea for two days');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (48, 10, 16, '2026-12-02 10:30:00.000', 60, N'Pending', N'Routine health check-up');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (49, 11, 16, '2026-12-03 11:30:00.000', 60, N'Pending', N'Coughing and nasal discharge');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (50, 12, 16, '2026-12-04 12:30:00.000', 60, N'Pending', N'Skin lesions and scratching');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (51, 13, 16, '2026-12-05 13:30:00.000', 60, N'Pending', N'Routine health check-up');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (52, 14, 16, '2026-12-06 14:30:00.000', 60, N'Pending', N'Cow is not eating and has a fever');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (53, 15, 16, '2026-12-07 15:30:00.000', 60, N'Pending', N'Swollen udder and reduced milk yield');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (54, 16, 16, '2026-12-08 08:30:00.000', 60, N'Pending', N'Limping on one leg');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (55, 17, 16, '2026-12-09 09:30:00.000', 60, N'Pending', N'Stopped eating and seems lethargic');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (56, 18, 16, '2026-12-10 10:30:00.000', 60, N'Pending', N'Red patches on the skin');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (57, 11, 17, '2026-12-01 09:00:00.000', 60, N'Pending', N'Diarrhoea for two days');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (58, 12, 17, '2026-12-02 10:00:00.000', 60, N'Pending', N'Routine health check-up');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (59, 13, 17, '2026-12-03 11:00:00.000', 60, N'Pending', N'Weight loss despite normal feeding');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (60, 15, 17, '2026-12-05 13:00:00.000', 60, N'Pending', N'Limping on one leg');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (61, 16, 17, '2026-12-06 14:00:00.000', 60, N'Pending', N'Cow is not eating and has a fever');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (62, 18, 17, '2026-12-08 08:00:00.000', 60, N'Pending', N'Deworming and general check-up');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (63, 19, 17, '2026-12-09 09:00:00.000', 60, N'Pending', N'Stopped eating and seems lethargic');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (64, 20, 17, '2026-12-10 10:00:00.000', 60, N'Pending', N'Drop in egg production');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (65, 13, 18, '2026-12-01 09:30:00.000', 60, N'Pending', N'Skin lesions and scratching');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (66, 14, 18, '2026-12-02 10:30:00.000', 60, N'Pending', N'Limping on one leg');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (67, 15, 18, '2026-12-03 11:30:00.000', 60, N'Pending', N'Cow is not eating and has a fever');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (68, 16, 18, '2026-12-04 12:30:00.000', 60, N'Pending', N'Swollen udder and reduced milk yield');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (69, 17, 18, '2026-12-05 13:30:00.000', 60, N'Pending', N'Deworming and general check-up');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (70, 18, 18, '2026-12-06 14:30:00.000', 60, N'Pending', N'Stopped eating and seems lethargic');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (71, 19, 18, '2026-12-07 15:30:00.000', 60, N'Pending', N'Red patches on the skin');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (72, 20, 18, '2026-12-08 08:30:00.000', 60, N'Pending', N'Birds are weak and not drinking');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (73, 21, 18, '2026-12-09 09:30:00.000', 60, N'Pending', N'Several birds are coughing and sneezing');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (74, 22, 18, '2026-12-10 10:30:00.000', 60, N'Pending', N'Drop in egg production');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (75, 24, 13, '2026-12-02 09:00:00.000', 60, N'Cancelled', N'high fever');
INSERT INTO dbo.[Appointments] ([appointment_ID], [animal_ID], [veterinarian_ID], [appointment_date], [appointment_duration_minutes], [status], [detail]) VALUES (76, 24, 21, '2026-12-03 09:00:00.000', 30, N'Completed', N'high fever');
SET IDENTITY_INSERT dbo.[Appointments] OFF;
GO

-- Data for dbo.HealthRecords
SET IDENTITY_INSERT dbo.[HealthRecords] ON;
INSERT INTO dbo.[HealthRecords] ([record_ID], [animal_ID], [veterinarian_ID], [diagnosis], [treatment], [record_date], [reported_by_user_ID], [case_status], [description]) VALUES (1, 4, 12, N'Mastitis', N'Intramammary antibiotics for 5 days', '2026-10-21 16:58:10.277', 12, N'Resolved', N'Swollen udder and reduced milk yield');
INSERT INTO dbo.[HealthRecords] ([record_ID], [animal_ID], [veterinarian_ID], [diagnosis], [treatment], [record_date], [reported_by_user_ID], [case_status], [description]) VALUES (2, 4, 12, N'Tick infestation', N'Acaricide spray, repeat in 14 days', '2026-11-25 16:58:10.277', 12, N'Under Treatment', N'Heavy ticks on ears and legs');
INSERT INTO dbo.[HealthRecords] ([record_ID], [animal_ID], [veterinarian_ID], [diagnosis], [treatment], [record_date], [reported_by_user_ID], [case_status], [description]) VALUES (3, 9, 12, N'Internal parasites', N'Deworming (albendazole)', '2026-10-01 16:58:10.277', 12, N'Resolved', N'Weight loss despite normal feeding');
INSERT INTO dbo.[HealthRecords] ([record_ID], [animal_ID], [veterinarian_ID], [diagnosis], [treatment], [record_date], [reported_by_user_ID], [case_status], [description]) VALUES (4, 5, 12, N'Mastitis', N'Antibiotics', '2026-11-10 16:58:10.277', 12, N'Resolved', N'Reduced milk yield');
INSERT INTO dbo.[HealthRecords] ([record_ID], [animal_ID], [veterinarian_ID], [diagnosis], [treatment], [record_date], [reported_by_user_ID], [case_status], [description]) VALUES (5, 10, 12, N'Internal parasites', N'Deworming', '2026-11-15 16:58:10.277', 12, N'Resolved', N'Poor body condition');
INSERT INTO dbo.[HealthRecords] ([record_ID], [animal_ID], [veterinarian_ID], [diagnosis], [treatment], [record_date], [reported_by_user_ID], [case_status], [description]) VALUES (6, 13, 12, N'Pneumonia', N'Antibiotics and rest', '2026-11-26 16:58:10.277', 12, N'Open', N'Coughing and fever');
INSERT INTO dbo.[HealthRecords] ([record_ID], [animal_ID], [veterinarian_ID], [diagnosis], [treatment], [record_date], [reported_by_user_ID], [case_status], [description]) VALUES (7, 18, 13, N'Skin mange', N'Ivermectin', '2026-11-12 16:58:10.277', 13, N'Resolved', N'Scratching');
INSERT INTO dbo.[HealthRecords] ([record_ID], [animal_ID], [veterinarian_ID], [diagnosis], [treatment], [record_date], [reported_by_user_ID], [case_status], [description]) VALUES (8, 19, 13, N'Swine fever suspect', N'Isolation and monitoring', '2026-11-27 16:58:10.277', 13, N'Open', N'High fever, red skin');
INSERT INTO dbo.[HealthRecords] ([record_ID], [animal_ID], [veterinarian_ID], [diagnosis], [treatment], [record_date], [reported_by_user_ID], [case_status], [description]) VALUES (9, 6, 16, N'Foot rot', N'Hoof trimming and antibiotics', '2026-11-18 16:58:10.277', 16, N'Open', N'Limping on the back left leg');
INSERT INTO dbo.[HealthRecords] ([record_ID], [animal_ID], [veterinarian_ID], [diagnosis], [treatment], [record_date], [reported_by_user_ID], [case_status], [description]) VALUES (10, 7, 16, N'Tick infestation', N'Acaricide spray', '2026-10-28 16:58:10.277', 16, N'Resolved', N'Ticks on ears');
INSERT INTO dbo.[HealthRecords] ([record_ID], [animal_ID], [veterinarian_ID], [diagnosis], [treatment], [record_date], [reported_by_user_ID], [case_status], [description]) VALUES (11, 12, 16, N'Foot rot', N'Hoof trimming', '2026-11-21 16:58:10.277', 16, N'Under Treatment', N'Lameness');
INSERT INTO dbo.[HealthRecords] ([record_ID], [animal_ID], [veterinarian_ID], [diagnosis], [treatment], [record_date], [reported_by_user_ID], [case_status], [description]) VALUES (12, 14, 17, N'Milk fever', N'Calcium borogluconate injection', '2026-11-05 16:58:10.277', 17, N'Resolved', N'Weakness shortly after calving');
INSERT INTO dbo.[HealthRecords] ([record_ID], [animal_ID], [veterinarian_ID], [diagnosis], [treatment], [record_date], [reported_by_user_ID], [case_status], [description]) VALUES (13, 17, 17, N'Skin mange', N'Ivermectin injection', '2026-11-22 16:58:10.277', 17, N'Under Treatment', N'Red patches and scratching');
INSERT INTO dbo.[HealthRecords] ([record_ID], [animal_ID], [veterinarian_ID], [diagnosis], [treatment], [record_date], [reported_by_user_ID], [case_status], [description]) VALUES (14, 15, 17, N'Lumpy skin disease', N'Supportive care', '2026-10-11 16:58:10.277', 17, N'Resolved', N'Skin nodules');
INSERT INTO dbo.[HealthRecords] ([record_ID], [animal_ID], [veterinarian_ID], [diagnosis], [treatment], [record_date], [reported_by_user_ID], [case_status], [description]) VALUES (15, 16, 17, N'Mastitis', N'Antibiotics', '2026-11-19 16:58:10.277', 17, N'Under Treatment', N'Swollen udder');
INSERT INTO dbo.[HealthRecords] ([record_ID], [animal_ID], [veterinarian_ID], [diagnosis], [treatment], [record_date], [reported_by_user_ID], [case_status], [description]) VALUES (16, 20, 18, N'Newcastle disease', N'Supportive care, vaccination', '2026-11-23 16:58:10.277', 18, N'Open', N'Coughing and weak birds');
INSERT INTO dbo.[HealthRecords] ([record_ID], [animal_ID], [veterinarian_ID], [diagnosis], [treatment], [record_date], [reported_by_user_ID], [case_status], [description]) VALUES (17, 21, 18, N'Coccidiosis', N'Anticoccidial in water', '2026-11-16 16:58:10.277', 18, N'Resolved', N'Bloody droppings');
INSERT INTO dbo.[HealthRecords] ([record_ID], [animal_ID], [veterinarian_ID], [diagnosis], [treatment], [record_date], [reported_by_user_ID], [case_status], [description]) VALUES (18, 22, 18, N'Coccidiosis', N'Anticoccidial in water', '2026-11-16 16:58:10.277', 18, N'Under Treatment', N'Bloody droppings');
SET IDENTITY_INSERT dbo.[HealthRecords] OFF;
GO

-- Data for dbo.Vaccinations
SET IDENTITY_INSERT dbo.[Vaccinations] ON;
INSERT INTO dbo.[Vaccinations] ([vaccination_ID], [animal_ID], [vaccine_name], [vaccination_date], [next_due_date]) VALUES (1, 4, N'Foot and Mouth Disease', '2026-05-30', '2026-12-05');
INSERT INTO dbo.[Vaccinations] ([vaccination_ID], [animal_ID], [vaccine_name], [vaccination_date], [next_due_date]) VALUES (2, 4, N'Brucellosis', '2026-01-30', '2027-01-30');
INSERT INTO dbo.[Vaccinations] ([vaccination_ID], [animal_ID], [vaccine_name], [vaccination_date], [next_due_date]) VALUES (3, 4, N'Lumpy Skin Disease', '2025-09-30', '2026-09-30');
INSERT INTO dbo.[Vaccinations] ([vaccination_ID], [animal_ID], [vaccine_name], [vaccination_date], [next_due_date]) VALUES (4, 4, N'Lumpy Skin Disease', '2024-09-30', '2025-09-30');
INSERT INTO dbo.[Vaccinations] ([vaccination_ID], [animal_ID], [vaccine_name], [vaccination_date], [next_due_date]) VALUES (5, 9, N'Peste des Petits Ruminants (PPR)', '2026-08-30', '2027-08-30');
INSERT INTO dbo.[Vaccinations] ([vaccination_ID], [animal_ID], [vaccine_name], [vaccination_date], [next_due_date]) VALUES (6, 14, N'Anthrax', '2025-12-30', '2026-10-30');
INSERT INTO dbo.[Vaccinations] ([vaccination_ID], [animal_ID], [vaccine_name], [vaccination_date], [next_due_date]) VALUES (7, 17, N'Foot and Mouth Disease', '2026-09-30', '2027-03-30');
INSERT INTO dbo.[Vaccinations] ([vaccination_ID], [animal_ID], [vaccine_name], [vaccination_date], [next_due_date]) VALUES (8, 20, N'Newcastle Diseae', '2026-11-09', '2026-12-10');
INSERT INTO dbo.[Vaccinations] ([vaccination_ID], [animal_ID], [vaccine_name], [vaccination_date], [next_due_date]) VALUES (9, 20, N'Brucellosis', '2026-11-30', '2026-12-01');
INSERT INTO dbo.[Vaccinations] ([vaccination_ID], [animal_ID], [vaccine_name], [vaccination_date], [next_due_date]) VALUES (11, 24, N'nrity', '2026-12-01', '2028-02-01');
INSERT INTO dbo.[Vaccinations] ([vaccination_ID], [animal_ID], [vaccine_name], [vaccination_date], [next_due_date]) VALUES (12, 24, N'nrity', '2026-11-30', '2029-10-01');
SET IDENTITY_INSERT dbo.[Vaccinations] OFF;
GO

-- Data for dbo.AuditLogs
SET IDENTITY_INSERT dbo.[AuditLogs] ON;
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (1, NULL, N'cyu@gmail.com', N'REGISTER_SUCCESS', N'Role:Farmer', N'::1', 1, NULL, '2026-12-01 12:28:55.5757296');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (2, 20, N'cyu@gmail.com', N'LOGIN_SUCCESS', N'Auth', N'::1', 1, NULL, '2026-12-01 12:29:22.0741867');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (3, 20, NULL, N'FARM_CREATED', N'Farm:8', N'::1', 1, N'cyu farm', '2026-12-01 12:31:47.5557179');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (4, 20, NULL, N'ANIMAL_CREATED', N'Animal:24', N'::1', 1, N'a11', '2026-12-01 12:32:33.7611070');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (5, 20, NULL, N'APPOINTMENT_REQUESTED', N'Appointment:75', N'::1', 1, N'Vet:13', '2026-12-01 12:33:19.0618838');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (6, 20, N'cyu@gmail.com', N'LOGOUT', N'Auth', N'::1', 1, NULL, '2026-12-01 12:37:29.3078513');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (7, NULL, N'liza@gmail.com', N'REGISTER_SUCCESS', N'Role:Veterinarian', N'::1', 1, NULL, '2026-12-01 12:39:16.1717293');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (8, 21, N'liza@gmail.com', N'LOGIN_SUCCESS', N'Auth', N'::1', 1, NULL, '2026-12-01 12:39:34.3245073');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (9, 21, N'liza@gmail.com', N'MFA_ENABLED', N'Auth', N'::1', 1, NULL, '2026-12-01 12:42:22.8147012');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (10, 21, N'liza@gmail.com', N'LOGOUT', N'Auth', N'::1', 1, NULL, '2026-12-01 12:50:29.3133622');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (11, NULL, N'lucyadmin@gmail.com', N'REGISTER_SUCCESS', N'Role:Farmer', N'::1', 1, NULL, '2026-12-01 12:51:16.0305153');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (12, 22, N'lucyadmin@gmail.com', N'LOGIN_SUCCESS', N'Auth', N'::1', 1, NULL, '2026-12-01 12:53:22.2152805');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (13, 22, N'lucyadmin@gmail.com', N'MFA_SETUP_FAILED', N'Auth', N'::1', 0, NULL, '2026-12-01 12:53:58.0717977');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (14, 22, N'lucyadmin@gmail.com', N'MFA_SETUP_FAILED', N'Auth', N'::1', 0, NULL, '2026-12-01 12:54:11.6666696');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (15, 22, N'lucyadmin@gmail.com', N'MFA_ENABLED', N'Auth', N'::1', 1, NULL, '2026-12-01 12:55:29.8263822');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (16, 22, N'lucyadmin@gmail.com', N'LOGOUT', N'Auth', N'::1', 1, NULL, '2026-12-01 13:22:15.4237428');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (17, 20, N'cyu@gmail.com', N'LOGIN_SUCCESS', N'Auth', N'::1', 1, NULL, '2026-12-01 14:08:32.3002592');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (18, 20, NULL, N'APPOINTMENT_CANCELLED', N'Appointment:75', N'::1', 1, NULL, '2026-12-01 14:09:17.1211729');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (19, 20, N'cyu@gmail.com', N'LOGOUT', N'Auth', N'::1', 1, NULL, '2026-12-01 14:09:19.3140207');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (20, 22, N'lucyadmin@gmail.com', N'MFA_CHALLENGE_ISSUED', N'Auth', N'::1', 1, NULL, '2026-12-01 14:10:19.8154737');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (21, 22, N'lucyadmin@gmail.com', N'LOGIN_SUCCESS_MFA', N'Auth', N'::1', 1, NULL, '2026-12-01 14:11:41.8614080');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (22, 22, NULL, N'VET_VERIFIED', N'User:21', N'::1', 1, NULL, '2026-12-01 14:12:01.6891543');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (23, 22, N'lucyadmin@gmail.com', N'LOGOUT', N'Auth', N'::1', 1, NULL, '2026-12-01 14:12:20.2625691');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (24, 20, N'cyu@gmail.com', N'LOGIN_SUCCESS', N'Auth', N'::1', 1, NULL, '2026-12-01 14:12:54.2127735');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (25, 20, NULL, N'APPOINTMENT_REQUESTED', N'Appointment:76', N'::1', 1, N'Vet:21', '2026-12-01 14:13:37.5775309');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (26, 20, N'cyu@gmail.com', N'LOGOUT', N'Auth', N'::1', 1, NULL, '2026-12-01 14:13:56.4643009');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (27, 21, N'liza@gmail.com', N'MFA_CHALLENGE_ISSUED', N'Auth', N'::1', 1, NULL, '2026-12-01 14:14:07.2970869');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (28, 21, N'liza@gmail.com', N'MFA_CHALLENGE_FAILED', N'Auth', N'::1', 0, NULL, '2026-12-01 14:14:28.1021516');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (29, 21, N'liza@gmail.com', N'MFA_CHALLENGE_FAILED', N'Auth', N'::1', 0, NULL, '2026-12-01 14:14:43.4667116');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (30, 21, N'liza@gmail.com', N'MFA_CHALLENGE_FAILED', N'Auth', N'::1', 0, NULL, '2026-12-01 14:14:55.8298183');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (31, 21, N'liza@gmail.com', N'MFA_CHALLENGE_FAILED', N'Auth', N'::1', 0, NULL, '2026-12-01 14:15:09.6159346');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (32, 21, N'liza@gmail.com', N'LOGIN_SUCCESS_MFA', N'Auth', N'::1', 1, NULL, '2026-12-01 14:15:37.5498164');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (33, 21, NULL, N'APPOINTMENT_ACCEPTED', N'Appointment:76', N'::1', 1, NULL, '2026-12-01 14:16:04.0555025');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (34, 21, NULL, N'APPOINTMENT_COMPLETED', N'Appointment:76', N'::1', 1, NULL, '2026-12-01 14:16:16.1138842');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (35, 21, NULL, N'VACCINATION_CREATED', N'Vaccination:11', N'::1', 1, N'a11', '2026-12-01 14:18:01.7681107');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (36, 21, NULL, N'VACCINATION_CREATED', N'Vaccination:12', N'::1', 1, N'a11', '2026-12-01 14:18:38.6284415');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (37, 21, N'liza@gmail.com', N'LOGOUT', N'Auth', N'::1', 1, NULL, '2026-12-01 14:19:12.1534934');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (38, 22, N'lucyadmin@gmail.com', N'MFA_CHALLENGE_ISSUED', N'Auth', N'::1', 1, NULL, '2026-12-01 14:19:58.9625040');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (39, 22, N'lucyadmin@gmail.com', N'LOGIN_SUCCESS_MFA', N'Auth', N'::1', 1, NULL, '2026-12-01 14:20:20.3691389');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (40, 22, N'lucyadmin@gmail.com', N'LOGOUT', N'Auth', N'::1', 1, NULL, '2026-12-01 14:46:23.6971324');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (41, 20, N'cyu@gmail.com', N'LOGIN_SUCCESS', N'Auth', N'::1', 1, NULL, '2026-12-02 09:34:17.2213854');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (42, 20, N'cyu@gmail.com', N'LOGOUT', N'Auth', N'::1', 1, NULL, '2026-12-02 09:58:18.1301915');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (43, 21, N'liza@gmail.com', N'MFA_CHALLENGE_ISSUED', N'Auth', N'::1', 1, NULL, '2026-12-02 10:02:51.7007693');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (44, 21, N'liza@gmail.com', N'LOGIN_SUCCESS_MFA', N'Auth', N'::1', 1, NULL, '2026-12-02 10:05:46.2345112');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (45, 21, N'liza@gmail.com', N'LOGOUT', N'Auth', N'::1', 1, NULL, '2026-12-02 10:06:02.7344718');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (46, 22, N'lucyadmin@gmail.com', N'MFA_CHALLENGE_ISSUED', N'Auth', N'::1', 1, NULL, '2026-12-02 10:06:24.7630712');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (47, 22, N'lucyadmin@gmail.com', N'LOGIN_SUCCESS_MFA', N'Auth', N'::1', 1, NULL, '2026-12-02 10:06:43.4678569');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (48, 22, NULL, N'REPORT_EXPORTED', N'Reports', N'::1', 1, N'18 rows', '2026-12-02 10:07:53.1333487');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (49, 22, NULL, N'REPORT_EXPORTED', N'Reports', N'::1', 1, N'18 rows', '2026-12-02 10:07:54.4210094');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (50, 22, NULL, N'REPORT_EXPORTED', N'Reports', N'::1', 1, N'18 rows', '2026-12-02 10:07:56.7896101');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (51, 22, NULL, N'VET_VERIFIED', N'User:18', N'::1', 1, NULL, '2026-12-02 10:08:28.5605766');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (52, 22, NULL, N'VET_VERIFIED', N'User:17', N'::1', 1, NULL, '2026-12-02 10:08:29.8499519');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (53, 22, NULL, N'VET_REVOKED', N'User:17', N'::1', 1, NULL, '2026-12-02 10:08:31.9094511');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (54, 22, N'lucyadmin@gmail.com', N'LOGOUT', N'Auth', N'::1', 1, NULL, '2026-12-02 10:32:55.3142847');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (55, 21, N'liza@gmail.com', N'MFA_CHALLENGE_ISSUED', N'Auth', N'::1', 1, NULL, '2026-12-02 10:48:53.7319397');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (56, 20, N'cyu@gmail.com', N'LOGIN_SUCCESS', N'Auth', N'::1', 1, NULL, '2026-12-02 10:55:21.3449212');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (57, 20, N'cyu@gmail.com', N'LOGOUT', N'Auth', N'::1', 1, NULL, '2026-12-02 10:56:22.8457692');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (58, 20, N'cyu@gmail.com', N'LOGIN_FAILED', N'Auth', N'::1', 0, N'Wrong password', '2026-12-02 11:06:39.5545245');
INSERT INTO dbo.[AuditLogs] ([audit_ID], [user_ID], [user_email], [action], [entity], [ip_address], [success], [details], [created_at]) VALUES (59, 20, N'cyu@gmail.com', N'LOGIN_SUCCESS', N'Auth', N'::1', 1, NULL, '2026-12-02 11:06:41.6759532');
SET IDENTITY_INSERT dbo.[AuditLogs] OFF;
GO

