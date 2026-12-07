-- Load only into the separately created and seeded reporting verification database.
IF DB_NAME() <> N'SmartTimeLeaveReportingCheck' THROW 50001, 'Wrong database for reporting fixtures', 1;
SET XACT_ABORT ON;
BEGIN TRANSACTION;
DECLARE @employee int = (SELECT UserId FROM dbo.Users WHERE Email = N'emp5@smarttime.test');
DECLARE @other int = (SELECT UserId FROM dbo.Users WHERE Email = N'emp7@smarttime.test');
DECLARE @yearBoundary int = (SELECT UserId FROM dbo.Users WHERE Email = N'emp6@smarttime.test');
DECLARE @casual int = (SELECT LeaveTypeId FROM dbo.LeaveTypes WHERE TypeName = N'Casual');
DECLARE @sick int = (SELECT LeaveTypeId FROM dbo.LeaveTypes WHERE TypeName = N'Sick');
DECLARE @annual int = (SELECT LeaveTypeId FROM dbo.LeaveTypes WHERE TypeName = N'Annual');
IF EXISTS (SELECT 1 FROM dbo.LeaveRequests WHERE UserId = @employee) THROW 50002, 'Reporting fixtures already exist', 1;

INSERT dbo.LeaveRequests (UserId, LeaveTypeId, StartDate, EndDate, Hours, Status, Reason)
VALUES (@employee,@casual,'2026-10-30','2026-11-02',16,N'Pending',N'Private reporting fixture');
DECLARE @cross int = SCOPE_IDENTITY();
INSERT dbo.WorkflowLeaveDays (LeaveRequestId, WorkDate, Hours)
VALUES (@cross,'2026-10-30',8),(@cross,'2026-11-02',8);
UPDATE dbo.LeaveBalances SET Pending = Pending + 2 WHERE UserId = @employee AND LeaveTypeId = @casual AND Year = 2026;

INSERT dbo.LeaveRequests (UserId, LeaveTypeId, StartDate, EndDate, Hours, Status, Reason)
VALUES (@employee,@sick,'2026-11-04','2026-11-04',4,N'Approved',N'Private reporting fixture');
INSERT dbo.WorkflowLeaveDays (LeaveRequestId, WorkDate, Hours) VALUES (SCOPE_IDENTITY(),'2026-11-04',4);

INSERT dbo.LeaveRequests (UserId, LeaveTypeId, StartDate, EndDate, Hours, Status)
VALUES (@employee,@annual,'2026-11-05','2026-11-05',8,N'Approved');
INSERT dbo.WorkflowLeaveDays (LeaveRequestId, WorkDate, Hours) VALUES (SCOPE_IDENTITY(),'2026-11-05',8);
INSERT dbo.Holidays (HolidayDate, Name) VALUES ('2026-11-05',N'Reporting test weekday holiday');

INSERT dbo.LeaveRequests (UserId, LeaveTypeId, StartDate, EndDate, Hours, Status) VALUES
  (@other,@annual,'2026-11-09','2026-11-09',4,N'Approved'),
  (@other,@annual,'2026-11-09','2026-11-09',8,N'Approved'),
  (@other,@annual,'2026-11-09','2026-11-10',7,N'Approved'),
  (@yearBoundary,@sick,'2025-12-31','2026-01-01',16,N'Approved');

INSERT dbo.Timesheets (UserId, WeekStart, Status) VALUES (@employee,'2026-10-26',N'Submitted');
DECLARE @oct int = SCOPE_IDENTITY();
INSERT dbo.Timesheets (UserId, WeekStart, Status) VALUES (@employee,'2026-11-02',N'Submitted');
DECLARE @nov int = SCOPE_IDENTITY();
INSERT dbo.TimesheetEntries (TimesheetId, WorkDate, Hours, Source, IsConfirmed, Note) VALUES
  (@oct,'2026-10-29',5,N'Manual',1,N'Private work note'),
  (@oct,'2026-10-30',6,N'Manual',1,NULL),
  (@nov,'2026-11-02',2,N'Manual',1,NULL),
  (@nov,'2026-11-04',3,N'Manual',1,NULL),
  (@nov,'2026-11-04',4,N'Leave',1,NULL),
  (@nov,'2026-11-05',2.5,N'Manual',1,NULL),
  (@nov,'2026-11-06',7,N'Manual',1,NULL);
COMMIT;
GO
