# Surge HR workspace

Sign in with the seeded HR account. The HR Overview, Employee Records, Leave Policies, Leave Balances, Public Holidays, Audit Logs, and HR Reports use the existing Express and SQL Server setup. The original HR status page at `/hr` and its `GET /api/hr/ping` remain available.

Policy and holiday creation/editing and balance assignments/adjustments require confirmation. Express checks the HR role before reaching the routes and verifies that the actor still has an active HR account before writes. A SQL transaction saves each change and its audit entry together. The audit view shows the latest 100 HR administrative records with actor, action, record ID, detail, and UTC timestamp.

A balance assignment makes an employee eligible for that leave policy in the selected year. Editing a policy does not overwrite assigned entitlements or pending and used amounts. Adjustments cannot put entitlement below used plus pending days. The live Employee workflow reads assigned balances, policy rules and public holidays. See [Live Employee and Manager workflow](employee-manager-workflow.md) for the additive migration. No schema changes are required.

The HR reporting API reads workforce, leave and approved working-time summaries. Responses and CSV files omit passwords, raw Calendar/Jira/Git activity, and leave reasons. Leave history lists requests by their start year. Approved leave distribution counts the eligible days within the selected year, and working time uses the date worked. Exports use the selected scope. Work is filtered by year and team. See [Shared reporting rules](reporting-workflow.md).

## Local database access

The local app SQL user needs SELECT on Users, Roles, Teams, LeaveTypes, Holidays, LeaveBalances, LeaveRequests, and AuditLog. It also needs INSERT and UPDATE on LeaveTypes, Holidays, and LeaveBalances, and INSERT on AuditLog. The HR routes do not require access to timesheet activity tables or permissions to delete records. Apply grants for the app principal in the correct local database through the database owner. Keep credentials in the ignored server environment file.
