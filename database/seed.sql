/* Smart Time & Leave - sample data for demos and testing.
   Run AFTER schema.sql. Every user's password is:  Password123!
   (Sample data only. Holiday dates below are examples, not an official calendar.) */

INSERT INTO Roles (RoleName) VALUES
 ('Employee'),('Manager'),('ProjectManager'),('HR'),('Payroll'),('Leadership');

INSERT INTO Teams (TeamName) VALUES ('Team Alpha'),('Team Beta');

DECLARE @pw NVARCHAR(100) = '$2a$10$1uqVheqD00i/PVZmLF2I/uE54CH3NzVuEnAUjRDpn4/c.7u.OIqKC';

-- 16 users across all 6 roles
INSERT INTO Users (FullName, Email, PasswordHash, RoleId) VALUES
 ('Hana Perera',     'hr@smarttime.test',       @pw, (SELECT RoleId FROM Roles WHERE RoleName='HR')),
 ('Pavan Silva',     'payroll@smarttime.test',  @pw, (SELECT RoleId FROM Roles WHERE RoleName='Payroll')),
 ('Lakshmi Fernando','leader@smarttime.test',   @pw, (SELECT RoleId FROM Roles WHERE RoleName='Leadership')),
 ('Mohan Jayasinghe','manager.alpha@smarttime.test', @pw, (SELECT RoleId FROM Roles WHERE RoleName='Manager')),
 ('Nadia Rahman',    'manager.beta@smarttime.test',  @pw, (SELECT RoleId FROM Roles WHERE RoleName='Manager')),
 ('Ravi Kumar',      'pm1@smarttime.test',      @pw, (SELECT RoleId FROM Roles WHERE RoleName='ProjectManager')),
 ('Sara Dias',       'pm2@smarttime.test',      @pw, (SELECT RoleId FROM Roles WHERE RoleName='ProjectManager')),
 ('Amal Wickrama',   'emp1@smarttime.test',     @pw, (SELECT RoleId FROM Roles WHERE RoleName='Employee')),
 ('Binara Gunawardena','emp2@smarttime.test',   @pw, (SELECT RoleId FROM Roles WHERE RoleName='Employee')),
 ('Chamari Herath',  'emp3@smarttime.test',     @pw, (SELECT RoleId FROM Roles WHERE RoleName='Employee')),
 ('Dinesh Bandara',  'emp4@smarttime.test',     @pw, (SELECT RoleId FROM Roles WHERE RoleName='Employee')),
 ('Eshani Rathnayake','emp5@smarttime.test',    @pw, (SELECT RoleId FROM Roles WHERE RoleName='Employee')),
 ('Farhan Ismail',   'emp6@smarttime.test',     @pw, (SELECT RoleId FROM Roles WHERE RoleName='Employee')),
 ('Gayani Karunaratne','emp7@smarttime.test',   @pw, (SELECT RoleId FROM Roles WHERE RoleName='Employee')),
 ('Harsha Mendis',   'emp8@smarttime.test',     @pw, (SELECT RoleId FROM Roles WHERE RoleName='Employee')),
 ('Ishara Abeysekara','emp9@smarttime.test',    @pw, (SELECT RoleId FROM Roles WHERE RoleName='Employee'));

-- Team Alpha: manager.alpha + emp1..emp5. Team Beta: manager.beta + emp6..emp9.
UPDATE Users SET TeamId=(SELECT TeamId FROM Teams WHERE TeamName='Team Alpha')
 WHERE Email IN ('manager.alpha@smarttime.test','emp1@smarttime.test','emp2@smarttime.test','emp3@smarttime.test','emp4@smarttime.test','emp5@smarttime.test');
UPDATE Users SET TeamId=(SELECT TeamId FROM Teams WHERE TeamName='Team Beta')
 WHERE Email IN ('manager.beta@smarttime.test','emp6@smarttime.test','emp7@smarttime.test','emp8@smarttime.test','emp9@smarttime.test');

-- Who approves whom
UPDATE u SET ManagerId=(SELECT UserId FROM Users WHERE Email='manager.alpha@smarttime.test')
  FROM Users u WHERE u.Email IN ('emp1@smarttime.test','emp2@smarttime.test','emp3@smarttime.test','emp4@smarttime.test','emp5@smarttime.test');
UPDATE u SET ManagerId=(SELECT UserId FROM Users WHERE Email='manager.beta@smarttime.test')
  FROM Users u WHERE u.Email IN ('emp6@smarttime.test','emp7@smarttime.test','emp8@smarttime.test','emp9@smarttime.test');

-- 3 projects
INSERT INTO Projects (ProjectName, ManagerId, IsBillable) VALUES
 ('Client Portal',    (SELECT UserId FROM Users WHERE Email='pm1@smarttime.test'), 1),
 ('Mobile App',       (SELECT UserId FROM Users WHERE Email='pm2@smarttime.test'), 1),
 ('Internal Tools',   (SELECT UserId FROM Users WHERE Email='pm1@smarttime.test'), 0);

INSERT INTO LeaveTypes (TypeName, AnnualDays, NoticeDays, MaxConsecutive) VALUES
 ('Annual', 14, 3, 10), ('Casual', 7, 0, 2), ('Sick', 7, 0, NULL);

INSERT INTO Holidays (HolidayDate, Name) VALUES
 ('2026-12-25','Christmas Day'), ('2027-01-01','New Year''s Day'),
 ('2027-02-04','Independence Day'), ('2027-05-01','May Day');

-- Balances for 2026 for every user and leave type (entitlement from the leave type)
INSERT INTO LeaveBalances (UserId, LeaveTypeId, Year, Entitled)
SELECT u.UserId, lt.LeaveTypeId, 2026, lt.AnnualDays FROM Users u CROSS JOIN LeaveTypes lt;

-- A few sample leave requests (one of each status)
INSERT INTO LeaveRequests (UserId, LeaveTypeId, StartDate, EndDate, Hours, Status, Reason, DecidedBy, DecidedAt) VALUES
 ((SELECT UserId FROM Users WHERE Email='emp1@smarttime.test'), (SELECT LeaveTypeId FROM LeaveTypes WHERE TypeName='Annual'), '2026-12-28','2026-12-30', 24, 'Pending',   'Family trip', NULL, NULL),
 ((SELECT UserId FROM Users WHERE Email='emp2@smarttime.test'), (SELECT LeaveTypeId FROM LeaveTypes WHERE TypeName='Sick'),   '2026-11-10','2026-11-10',  8, 'Approved',  'Fever', (SELECT UserId FROM Users WHERE Email='manager.alpha@smarttime.test'), SYSUTCDATETIME()),
 ((SELECT UserId FROM Users WHERE Email='emp6@smarttime.test'), (SELECT LeaveTypeId FROM LeaveTypes WHERE TypeName='Casual'), '2026-12-02','2026-12-02',  4, 'Rejected',  'Errand',(SELECT UserId FROM Users WHERE Email='manager.beta@smarttime.test'), SYSUTCDATETIME()),
 ((SELECT UserId FROM Users WHERE Email='emp3@smarttime.test'), (SELECT LeaveTypeId FROM LeaveTypes WHERE TypeName='Annual'), '2027-01-04','2027-01-05', 16, 'Cancelled', 'Plans changed', NULL, NULL);

-- One sample timesheet week with entries
INSERT INTO Timesheets (UserId, WeekStart, Status) VALUES ((SELECT UserId FROM Users WHERE Email='emp1@smarttime.test'), '2026-11-23', 'Draft');
INSERT INTO TimesheetEntries (TimesheetId, WorkDate, ProjectId, Hours, Source, IsConfirmed, Note)
SELECT t.TimesheetId, d.WorkDate, (SELECT ProjectId FROM Projects WHERE ProjectName='Client Portal'), 8, 'Manual', 1, 'Feature work'
  FROM Timesheets t CROSS JOIN (VALUES ('2026-11-23'),('2026-11-24'),('2026-11-25')) AS d(WorkDate)
 WHERE t.WeekStart='2026-11-23';
GO
