/* Smart Time & Leave - database schema (SQL Server / Azure SQL)
   Safe to re-run: it drops and recreates every table. Do NOT run it on a database you want to keep.
   Order matters: tables that other tables point to (via FOREIGN KEY) are created first. */

DROP TABLE IF EXISTS AuditLog;
DROP TABLE IF EXISTS TimesheetEntries;
DROP TABLE IF EXISTS Timesheets;
DROP TABLE IF EXISTS LeaveRequests;
DROP TABLE IF EXISTS LeaveBalances;
DROP TABLE IF EXISTS Holidays;
DROP TABLE IF EXISTS LeaveTypes;
DROP TABLE IF EXISTS Projects;
DROP TABLE IF EXISTS Users;
DROP TABLE IF EXISTS Teams;
DROP TABLE IF EXISTS Roles;
GO

CREATE TABLE Roles (
  RoleId   INT IDENTITY(1,1) PRIMARY KEY,
  RoleName NVARCHAR(30) NOT NULL UNIQUE   -- Employee, Manager, ProjectManager, HR, Payroll, Leadership
);

CREATE TABLE Teams (
  TeamId   INT IDENTITY(1,1) PRIMARY KEY,
  TeamName NVARCHAR(60) NOT NULL UNIQUE
);

CREATE TABLE Users (
  UserId       INT IDENTITY(1,1) PRIMARY KEY,
  FullName     NVARCHAR(100) NOT NULL,
  Email        NVARCHAR(150) NOT NULL UNIQUE,
  PasswordHash NVARCHAR(100) NOT NULL,          -- bcrypt hash, never the real password
  RoleId       INT NOT NULL REFERENCES Roles(RoleId),
  TeamId       INT NULL REFERENCES Teams(TeamId),
  ManagerId    INT NULL REFERENCES Users(UserId), -- who approves this person
  IsActive     BIT NOT NULL DEFAULT 1,
  CreatedAt    DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);

CREATE TABLE Projects (
  ProjectId   INT IDENTITY(1,1) PRIMARY KEY,
  ProjectName NVARCHAR(100) NOT NULL UNIQUE,
  ManagerId   INT NULL REFERENCES Users(UserId),   -- the project manager
  IsBillable  BIT NOT NULL DEFAULT 1
);

CREATE TABLE LeaveTypes (
  LeaveTypeId    INT IDENTITY(1,1) PRIMARY KEY,
  TypeName       NVARCHAR(50) NOT NULL UNIQUE,
  AnnualDays     DECIMAL(5,1) NOT NULL,            -- yearly entitlement
  NoticeDays     INT NOT NULL DEFAULT 0,           -- used by policy rules (TL-07)
  MaxConsecutive INT NULL
);

CREATE TABLE Holidays (
  HolidayId   INT IDENTITY(1,1) PRIMARY KEY,
  HolidayDate DATE NOT NULL UNIQUE,
  Name        NVARCHAR(100) NOT NULL
);

CREATE TABLE LeaveBalances (
  BalanceId   INT IDENTITY(1,1) PRIMARY KEY,
  UserId      INT NOT NULL REFERENCES Users(UserId),
  LeaveTypeId INT NOT NULL REFERENCES LeaveTypes(LeaveTypeId),
  Year        INT NOT NULL,
  Entitled    DECIMAL(5,1) NOT NULL,
  Used        DECIMAL(5,1) NOT NULL DEFAULT 0,
  Pending     DECIMAL(5,1) NOT NULL DEFAULT 0,
  CONSTRAINT UQ_Balance UNIQUE (UserId, LeaveTypeId, Year)
);

CREATE TABLE LeaveRequests (
  LeaveRequestId INT IDENTITY(1,1) PRIMARY KEY,
  UserId         INT NOT NULL REFERENCES Users(UserId),
  LeaveTypeId    INT NOT NULL REFERENCES LeaveTypes(LeaveTypeId),
  StartDate      DATE NOT NULL,
  EndDate        DATE NOT NULL,
  Hours          DECIMAL(5,1) NOT NULL,            -- half-day = 4
  Status         NVARCHAR(15) NOT NULL DEFAULT 'Pending'
                 CHECK (Status IN ('Pending','Approved','Rejected','Cancelled')),
  Reason         NVARCHAR(300) NULL,
  DecidedBy      INT NULL REFERENCES Users(UserId),
  DecisionNote   NVARCHAR(300) NULL,
  CreatedAt      DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
  DecidedAt      DATETIME2 NULL
);

CREATE TABLE Timesheets (
  TimesheetId INT IDENTITY(1,1) PRIMARY KEY,
  UserId      INT NOT NULL REFERENCES Users(UserId),
  WeekStart   DATE NOT NULL,                       -- the Monday of that week
  Status      NVARCHAR(15) NOT NULL DEFAULT 'Draft'
              CHECK (Status IN ('Draft','Submitted','Approved','Rejected')),
  CONSTRAINT UQ_Timesheet UNIQUE (UserId, WeekStart)
);

CREATE TABLE TimesheetEntries (
  EntryId     INT IDENTITY(1,1) PRIMARY KEY,
  TimesheetId INT NOT NULL REFERENCES Timesheets(TimesheetId),
  WorkDate    DATE NOT NULL,
  ProjectId   INT NULL REFERENCES Projects(ProjectId),
  Hours       DECIMAL(4,1) NOT NULL,
  Source      NVARCHAR(15) NOT NULL DEFAULT 'Manual'
              CHECK (Source IN ('Manual','Leave','Calendar','Jira','Git')),
  IsConfirmed BIT NOT NULL DEFAULT 1,              -- suggestions start as 0 until the employee confirms
  Note        NVARCHAR(200) NULL
);

CREATE TABLE AuditLog (
  AuditId    BIGINT IDENTITY(1,1) PRIMARY KEY,
  ActorId    INT NULL REFERENCES Users(UserId),
  Action     NVARCHAR(50) NOT NULL,                -- e.g. 'LeaveApproved'
  EntityType NVARCHAR(50) NOT NULL,
  EntityId   INT NULL,
  Detail     NVARCHAR(500) NULL,
  CreatedAt  DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO
