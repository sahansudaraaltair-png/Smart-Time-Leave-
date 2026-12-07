# Surge Payroll workspace

Sign in with the seeded Payroll account. Overview, Approved Timesheets, Approved Leave, Pay Periods, and Export Records share a read-only monthly selection. The application has no configured company pay-period schedule yet, so each period is a calendar month. Readiness is the percentage of employees with records in that period who have no export warnings. It does not infer a missing timesheet when there is no record.

## Export rules

- Working rows use approved timesheets only and include confirmed work dates within the selected period. A sheet with any unconfirmed entry or a work date outside its week is excluded in full. Leave-generated timesheet hours are excluded to avoid paying them twice. Confirmed work on an approved leave date is held because daily totals cannot establish whether the work took place outside the leave slot. Unaffected work dates remain eligible, including approved work on public holidays. See [Shared reporting rules](reporting-workflow.md).
- Leave is a separate record type and separate hour column. Approved leave is split by eligible dates within the selected period. Four-hour half days stay four hours. Public holidays and disputed or unallocated leave days are excluded with a warning.
- The export endpoint recalculates eligibility on download. No changes are made to time, leave, balances, approvals, or activity. Records for salary, tax, and payments are outside this workspace.
- The demo seed contains one draft timesheet and one approved leave request in November 2026. It does not contain an approved working-hours sheet.

## Local SQL access

Apply `database/payroll-timesheet-view.sql` in the intended local app database, then grant the app principal SELECT on `dbo.PayrollTimesheetFacts`. The app also reads existing Users, Roles, LeaveRequests, and LeaveTypes. Do not grant direct access to TimesheetEntries. The view exposes only dates, approval facts, flags, and an approved work total. No source metadata, notes, reasons, or draft hours are returned by the Payroll API. Only the authenticated, still-active Payroll role can read or export records.
