# Live Employee and Manager workflow

Employee and Manager pages use the existing Express server and local SQL Server. The sidebars, page layouts, and other workspaces are shared with the rest of Surge.

## Local setup

Apply [database/workflow.sql](../database/workflow.sql) as the owner of the intended, existing database. Apply [database/payroll-timesheet-view.sql](../database/payroll-timesheet-view.sql) first if it is missing. Then apply [database/reporting.sql](../database/reporting.sql) so the approved records are available to HR, Payroll and Leadership. These migrations do not reseed or reset the database.

Add the local application database user to the new database role. Substitute the database principal configured for that environment.

~~~sql
ALTER ROLE SurgeWorkflowApp ADD MEMBER SmartTimeLeaveDemoApp;
~~~

The application principal also needs the existing SELECT grants on Users, Roles, Teams, LeaveTypes, Holidays, LeaveRequests and PayrollTimesheetFacts, plus SELECT/UPDATE on LeaveBalances. Keep credentials in the ignored server environment file. The workflow's working-day clock defaults to Asia/Colombo. Set WORKFLOW_TIME_ZONE on the Express process to an IANA time zone if the team agrees to use a different business calendar.

## Employee and manager actions

- Employees can submit seven daily totals for a current or past week, view Manager comments, and resubmit rejected sheets. Time from pre-existing project, noted or linked entries is preserved. A week with an unresolved unconfirmed entry requires review before resubmission. Demo Calendar/Jira suggestion actions remain separate from real recorded hours.
- A leave request must use an assigned policy and its notice and maximum-day rules. A request is allocated to weekdays in one calendar year and blocked if any requested workday is a public holiday. Half-day requests reserve four hours on one day. Pending or approved leave for the same employee blocks overlapping requests. Managers see clashes with other employees as a warning.
- New pending leave reserves the allocated days. Approval moves the reservation to used. Rejection or cancellation releases it. An employee can cancel only their own pending requests. A Manager can act only on active direct reports' pending leave or submitted timesheets. These mutations, daily allocation (when written), balance changes and audit events commit together.
- Existing pending rows from the original seed lack reservations. Approving an allocatable legacy row consumes the available balance once; rejecting or cancelling it does not release an unrecorded reservation. Historical approved rows and existing balance totals are not migrated retroactively. Calendar views can reconstruct a legacy request when all workdays can be assigned reliably.
- Both in-app calendars reflect the approved allocation. Manager capacity subtracts those approved hours from an estimated eight-hour weekday per active direct report, excluding public holidays. The Employee timesheet shows approved leave separately and flags confirmed work on the same date. It preserves those hours and does not guess the time-of-day overlap. Correction/re-approval of an already approved sheet, external calendar syncing, live project availability, and source integrations remain separate work. [Approved reporting](reporting-workflow.md) uses the same daily allocation. Same-date work is held separately from eligible working time.

## Local SQL verification

Prepare a fresh, disposable database named SmartTimeLeaveWorkflowCheck on the local instance. Run the schema and seed scripts only against that test database, then apply the three migrations and matching read/write grants listed above. The test expects the seed's Employee and Manager accounts, with a current-year Casual assignment and two eligible next-week weekdays. It exercises live HTTP handlers against SQL through Supertest. It never connects to the demo database and leaves its fixtures in the disposable database.

~~~powershell
$env:SURGE_TEST_PASSWORD = '<documented demo password>'
node server/tests/workflow.integration.cjs
~~~
