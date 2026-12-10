-- Run against the intended Smart Time & Leave database as its owner.
-- Grant the app principal SELECT on this view only, not on TimesheetEntries.
CREATE OR ALTER VIEW dbo.PayrollTimesheetFacts
AS
WITH DailyWork AS (
    SELECT TimesheetId, WorkDate,
           MAX(CASE WHEN IsConfirmed = 0 THEN 1 ELSE 0 END) AS HasUnconfirmed,
           SUM(CASE WHEN IsConfirmed = 1 AND Source <> N'Leave' THEN Hours ELSE 0 END) AS ConfirmedWorkHours
    FROM dbo.TimesheetEntries
    GROUP BY TimesheetId, WorkDate
),
-- Work is reported by day. Any unconfirmed entry or invalid date disqualifies the entire weekly sheet.
SheetWork AS (
    SELECT t.TimesheetId, t.UserId, t.WeekStart, t.Status, d.WorkDate,
           MAX(CASE WHEN d.WorkDate < t.WeekStart OR d.WorkDate >= DATEADD(day, 7, t.WeekStart)
                    THEN 1 ELSE 0 END) OVER (PARTITION BY t.TimesheetId) AS HasInvalidWorkDate,
           MAX(COALESCE(d.HasUnconfirmed, 0)) OVER (PARTITION BY t.TimesheetId) AS HasUnconfirmed,
           COALESCE(d.ConfirmedWorkHours, 0) AS DayHours
    FROM dbo.Timesheets t
    LEFT JOIN DailyWork d ON d.TimesheetId = t.TimesheetId
)
SELECT TimesheetId, UserId, WeekStart, Status, WorkDate, HasUnconfirmed, HasInvalidWorkDate,
       CASE WHEN Status = N'Approved' AND HasUnconfirmed = 0 AND HasInvalidWorkDate = 0 THEN DayHours ELSE 0 END AS ApprovedWorkHours
FROM SheetWork;
GO
