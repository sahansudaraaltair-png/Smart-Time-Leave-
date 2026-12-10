-- Apply after workflow.sql and payroll-timesheet-view.sql. Existing business records are preserved.
CREATE OR ALTER VIEW dbo.ReportingLeaveFacts AS
WITH Approved AS (
    SELECT q.LeaveRequestId, q.UserId, q.LeaveTypeId, q.StartDate, q.EndDate, q.Hours,
           COUNT(d.WorkDate) AS DayCount, SUM(d.Hours) AS AllocatedHours,
           SUM(CASE WHEN d.WorkDate NOT BETWEEN q.StartDate AND q.EndDate
                         OR ((DATEDIFF(day, '19000101', d.WorkDate) % 7 + 7) % 7) >= 5
                    THEN 1 ELSE 0 END) AS InvalidDays
    FROM dbo.LeaveRequests q LEFT JOIN dbo.WorkflowLeaveDays d ON d.LeaveRequestId = q.LeaveRequestId
    WHERE q.Status = N'Approved'
    GROUP BY q.LeaveRequestId, q.UserId, q.LeaveTypeId, q.StartDate, q.EndDate, q.Hours
),
Digits AS (
    SELECT n FROM (VALUES (0),(1),(2),(3),(4),(5),(6),(7),(8),(9)) v(n)
),
DayNumbers AS (
    SELECT a.n + 10*b.n + 100*c.n AS n FROM Digits a CROSS JOIN Digits b CROSS JOIN Digits c
    WHERE a.n + 10*b.n + 100*c.n < 366
),
-- Older requests lack saved days. Consider weekdays outside public holidays.
LegacyDays AS (
    SELECT q.LeaveRequestId, day.WorkDate,
           COUNT(*) OVER (PARTITION BY q.LeaveRequestId) AS DayCount
    FROM Approved q
    JOIN DayNumbers o ON o.n <= DATEDIFF(day, q.StartDate, q.EndDate)
    CROSS APPLY (VALUES (DATEADD(day, -o.n, q.EndDate))) day(WorkDate)
    LEFT JOIN dbo.Holidays h ON h.HolidayDate = day.WorkDate
    WHERE q.DayCount = 0 AND DATEDIFF(day, q.StartDate, q.EndDate) BETWEEN 0 AND 365
      AND ((DATEDIFF(day, '19000101', day.WorkDate) % 7 + 7) % 7) < 5
      AND h.HolidayId IS NULL
),
-- Prefer the saved allocation. Infer older requests only when the hours fit the daily pattern.
Candidates AS (
    SELECT q.LeaveRequestId, q.UserId, q.LeaveTypeId, q.StartDate, q.EndDate, d.WorkDate, d.Hours
    FROM Approved q JOIN dbo.WorkflowLeaveDays d ON d.LeaveRequestId = q.LeaveRequestId
    WHERE q.InvalidDays = 0 AND q.AllocatedHours = q.Hours
    UNION ALL
    SELECT q.LeaveRequestId, q.UserId, q.LeaveTypeId, q.StartDate, q.EndDate, d.WorkDate,
           CONVERT(decimal(4,1), CASE WHEN d.DayCount = 1 THEN q.Hours ELSE 8 END)
    FROM Approved q JOIN LegacyDays d ON d.LeaveRequestId = q.LeaveRequestId
    WHERE (d.DayCount = 1 AND q.Hours IN (4, 8)) OR q.Hours = d.DayCount * 8
),
Unallocated AS (
    SELECT q.LeaveRequestId, q.UserId, q.LeaveTypeId, q.StartDate, q.EndDate
    FROM Approved q WHERE NOT EXISTS (SELECT 1 FROM Candidates d WHERE d.LeaveRequestId = q.LeaveRequestId)
),
Checked AS (
    -- Retain an issue code so reports can explain why some leave hours were held.
    SELECT d.*, CASE
      WHEN h.HolidayId IS NOT NULL THEN 'Holiday'
      WHEN COUNT(*) OVER (PARTITION BY d.UserId, d.WorkDate) > 1 THEN 'Overlap'
      WHEN EXISTS (SELECT 1 FROM Unallocated b WHERE b.UserId = d.UserId
                   AND d.WorkDate BETWEEN b.StartDate AND b.EndDate) THEN 'Overlap'
      ELSE NULL END AS Issue
    FROM Candidates d LEFT JOIN dbo.Holidays h ON h.HolidayDate = d.WorkDate
)
SELECT LeaveRequestId, UserId, LeaveTypeId, StartDate, EndDate, WorkDate,
       CASE WHEN Issue IS NULL THEN Hours ELSE 0 END AS ApprovedLeaveHours, Issue
FROM Checked
UNION ALL
SELECT LeaveRequestId, UserId, LeaveTypeId, StartDate, EndDate, NULL, 0, 'Allocation'
FROM Unallocated;
GO

-- Daily totals cannot show whether work happened outside a leave slot. Hold that day's work and preserve the source sheet.
CREATE OR ALTER VIEW dbo.ReportingWorkDays AS
WITH Checked AS (
    SELECT v.*, CASE WHEN h.HolidayId IS NULL THEN 0 ELSE 1 END AS IsHoliday,
      CASE WHEN v.ApprovedWorkHours > 0 AND h.HolidayId IS NULL AND EXISTS (
        SELECT 1 FROM dbo.ReportingLeaveFacts d
        WHERE d.UserId = v.UserId AND (
          (d.WorkDate = v.WorkDate AND (d.ApprovedLeaveHours > 0 OR d.Issue = 'Overlap'))
          OR (d.WorkDate IS NULL AND v.WorkDate BETWEEN d.StartDate AND d.EndDate
              AND ((DATEDIFF(day, '19000101', v.WorkDate) % 7 + 7) % 7) < 5)
        )
      ) THEN 1 ELSE 0 END AS HasLeaveConflict
    FROM dbo.PayrollTimesheetFacts v LEFT JOIN dbo.Holidays h ON h.HolidayDate = v.WorkDate
)
SELECT TimesheetId, UserId, WeekStart, Status, WorkDate, HasUnconfirmed, HasInvalidWorkDate,
       CASE WHEN HasLeaveConflict = 1 THEN 0 ELSE ApprovedWorkHours END AS ReportableHours,
       CASE WHEN HasLeaveConflict = 1 THEN ApprovedWorkHours ELSE 0 END AS HeldWorkHours,
       CASE WHEN IsHoliday = 1 THEN ApprovedWorkHours ELSE 0 END AS HolidayWorkHours
FROM Checked;
GO
GRANT SELECT ON dbo.ReportingLeaveFacts TO SurgeWorkflowApp;
GRANT SELECT ON dbo.ReportingWorkDays TO SurgeWorkflowApp;
GO
