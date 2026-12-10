# Live Employee and Manager timesheets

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
- Managers can see submitted timesheet totals for their active direct reports and approve or reject them. Drafts and raw work activity stay private. Each decision and its audit entry are saved in one transaction.
- Team calendar and capacity estimates use standard workdays and local public holidays. Historical leave remains available to authorised reports.

## Local SQL verification

Prepare a fresh, disposable database named SmartTimeLeaveSprint1Check on the local instance. Run the schema and seed scripts only against that test database, then apply the three migrations and matching read/write grants listed above. The test signs in with the seeded Employee, Manager and Payroll accounts. It covers submission, rejection, resubmission, approval, cross-team denial, approved Payroll hours and unavailable leave request routes. It exercises live HTTP handlers against SQL through Supertest. It never connects to the demo database and leaves its fixtures in the disposable database.

~~~powershell
$env:SURGE_TEST_PASSWORD = '<documented demo password>'
node server/tests/workflow.integration.cjs
~~~
