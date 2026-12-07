-- Apply as the owner of the intended Surge database. This migration does not change existing rows.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
IF OBJECT_ID(N'dbo.WorkflowLeaveDays', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.WorkflowLeaveDays (
    LeaveRequestId int NOT NULL REFERENCES dbo.LeaveRequests(LeaveRequestId),
    WorkDate date NOT NULL,
    Hours decimal(4,1) NOT NULL CHECK (Hours IN (4, 8)),
    CONSTRAINT PK_WorkflowLeaveDays PRIMARY KEY (LeaveRequestId, WorkDate)
  );
END;
IF DATABASE_PRINCIPAL_ID(N'SurgeWorkflowApp') IS NULL
  CREATE ROLE SurgeWorkflowApp;
COMMIT;
GO

-- The app can calculate daily hours without reading entry notes or external activity payloads.
CREATE OR ALTER VIEW dbo.WorkflowTimeEntries AS
SELECT EntryId, TimesheetId, WorkDate, ProjectId, Hours, Source, IsConfirmed,
       CONVERT(bit, CASE WHEN Note IS NULL OR Note = N'' THEN 0 ELSE 1 END) AS HasNote
FROM dbo.TimesheetEntries;
GO

-- Resubmission replaces plain manual rows through this view. Entries with a project, note or integration source are preserved.
CREATE OR ALTER VIEW dbo.WorkflowManualTime AS
SELECT EntryId, TimesheetId, WorkDate, ProjectId, Hours, Source, IsConfirmed
FROM dbo.TimesheetEntries
WHERE Source = N'Manual' AND ProjectId IS NULL AND (Note IS NULL OR Note = N'')
WITH CHECK OPTION;
GO

REVOKE UPDATE ON dbo.Timesheets FROM SurgeWorkflowApp;
REVOKE INSERT, DELETE ON dbo.WorkflowTimeEntries FROM SurgeWorkflowApp;
REVOKE UPDATE ON dbo.LeaveRequests FROM SurgeWorkflowApp;

GRANT SELECT, INSERT ON dbo.Timesheets TO SurgeWorkflowApp;
GRANT UPDATE ON dbo.Timesheets (Status) TO SurgeWorkflowApp;
GRANT SELECT ON dbo.WorkflowTimeEntries TO SurgeWorkflowApp;
GRANT SELECT, INSERT, DELETE ON dbo.WorkflowManualTime TO SurgeWorkflowApp;
GRANT SELECT, INSERT ON dbo.WorkflowLeaveDays TO SurgeWorkflowApp;
GRANT INSERT ON dbo.LeaveRequests TO SurgeWorkflowApp;
GRANT UPDATE ON dbo.LeaveRequests (Status, DecidedBy, DecidedAt, DecisionNote) TO SurgeWorkflowApp;
-- The app already has SELECT on workforce and policy tables and SELECT/UPDATE on balances for HR.
GRANT SELECT ON dbo.AuditLog TO SurgeWorkflowApp;
GRANT INSERT ON dbo.AuditLog TO SurgeWorkflowApp;
GO
