# Shared time and leave reporting

Apply database/reporting.sql as the owner of the intended local database after database/workflow.sql and database/payroll-timesheet-view.sql. The reporting migration grants SELECT on its views to the existing SurgeWorkflowApp role. It does not change approval records, leave ledgers, timesheets or source data.

- Approved leave is dated using the daily allocation saved by the workflow. Legacy approved rows can be inferred when they represent a single known half or full day, or exactly eight hours for each eligible workday. Weekends and public holidays are excluded. A subsequently added holiday excludes that day from reporting without changing historical balances.
- Monthly Payroll and Leadership reports use the day worked or taken. Payroll only exports the eligible portion of a cross-month request. HR distributes approved leave by the day taken in the selected year. HR request history keeps the original record and dates.
- Multiple leave allocations for the same employee and date, and ambiguous legacy allocations, are held. Payroll and HR surface exclusions. Leadership withholds capacity and utilisation when it cannot calculate the leave deduction reliably.
- A four-hour half-day deducts four hours of capacity. Approved work on a leave date is held because the schema stores daily totals, so the system cannot prove whether it overlapped the leave slot. The original work remains recorded. Work on other dates and otherwise eligible leave stay reportable. Approved work on a public holiday stays reportable as work, while that holiday contributes zero scheduled capacity. Holiday work is identified as a subset of reportable work.
- Leadership uses the current roster and standard weekday capacity, reports department totals only, and includes no individual records. HR report exports and Payroll CSV carry only fields authorised for their roles. Payroll readiness still measures employees who have a record in the selected month.

For local integration testing, create and seed a disposable database called SmartTimeLeaveReportingCheck. Apply the three migrations in order, create the local app user for the existing login, add it to SurgeWorkflowApp, and grant its existing seed/auth and workforce/leave read permissions. As the test database owner, apply server/tests/fixtures/reporting.sql once. Run the following command at the repository root.

~~~powershell
$env:SURGE_TEST_PASSWORD = '<documented demo password>'
node server/tests/reporting.integration.cjs
~~~
