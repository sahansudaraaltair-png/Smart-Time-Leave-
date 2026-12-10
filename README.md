# Surge Smart Time & Leave Assistant

Surge is the COMP50074 group project for submitting timesheets, reviewing them as a manager, and reporting on working hours. This Sprint 1 branch runs locally on SQL Server. Leave requests are planned for Sprint 2.

## Quick start in VS Code

If dependencies and the database are already set up, open the project folder in VS Code. Open **two PowerShell terminals** at the folder containing `README.md`, `server`, and `client`.

| Terminal | Command | What it starts |
|---|---|---|
| 1 | `npm.cmd --prefix server run dev` | Express API on port `4000` |
| 2 | `npm.cmd --prefix client run dev` | React website on port `5173` |

Keep both terminals running. Open [the Surge website](http://localhost:5173/). To check the API, open [the health endpoint](http://localhost:4000/api/health) and look for `"status":"ok"`. Signing in also checks the database connection.

## First-time setup

You need Git, Node.js with npm, SQL Server Express, and SQL Server Management Studio (SSMS). Vite requires Node **20.19+ within the 20.x series**, or **22.12+**. Check with `node --version`.

### 1. Set up SQL Server

In SSMS, select the local Surge database you want the app to use.

- **New database:** Create an empty database, for example `SmartTimeLeave`. Run [schema.sql](database/schema.sql), then [seed.sql](database/seed.sql).
- **Existing Surge database:** Keep its data. **`schema.sql` drops existing tables. Run the schema and seed scripts only on a new, empty database.**

For either setup, apply any missing migrations in this order: [payroll-timesheet-view.sql](database/payroll-timesheet-view.sql) → [workflow.sql](database/workflow.sql) → [reporting.sql](database/reporting.sql).

Use a dedicated local SQL login. Match the TCP port configured for your SQL Server instance. The example uses `127.0.0.1:1433`.

<details>
<summary>SQL permissions for the application login</summary>

Create or reuse the SQL login in SSMS under **Security → Logins**. Run this as the database owner after applying the migrations. Replace `SurgeLocalApp` with your login and database user name. Keep existing user mappings.

~~~sql
IF DATABASE_PRINCIPAL_ID(N'SurgeLocalApp') IS NULL
    CREATE USER [SurgeLocalApp] FOR LOGIN [SurgeLocalApp];

IF ISNULL(IS_ROLEMEMBER(N'SurgeWorkflowApp', N'SurgeLocalApp'), 0) = 0
    ALTER ROLE [SurgeWorkflowApp] ADD MEMBER [SurgeLocalApp];

GRANT SELECT ON OBJECT::dbo.Users TO [SurgeLocalApp];
GRANT SELECT ON OBJECT::dbo.Roles TO [SurgeLocalApp];
GRANT SELECT ON OBJECT::dbo.Teams TO [SurgeLocalApp];
GRANT SELECT ON OBJECT::dbo.LeaveRequests TO [SurgeLocalApp];
GRANT SELECT ON OBJECT::dbo.PayrollTimesheetFacts TO [SurgeLocalApp];
GRANT SELECT, INSERT, UPDATE ON OBJECT::dbo.LeaveTypes TO [SurgeLocalApp];
GRANT SELECT, INSERT, UPDATE ON OBJECT::dbo.Holidays TO [SurgeLocalApp];
GRANT SELECT, INSERT, UPDATE ON OBJECT::dbo.LeaveBalances TO [SurgeLocalApp];
~~~

The workflow role grants access to the workflow and reporting views and audit operations. The app does not need direct access to `TimesheetEntries`.

</details>

### 2. Configure the API and install dependencies

From the project root, run these commands once for a fresh setup. They preserve an existing `server/.env` and install the versions in the two lockfiles.

~~~powershell
if (-not (Test-Path -LiteralPath 'server/.env')) {
    Copy-Item -LiteralPath 'server/.env.example' -Destination 'server/.env'
}
npm.cmd --prefix server ci
npm.cmd --prefix client ci
~~~

Open `server/.env`. Set `DB_SERVER`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` to your local SQL Server details. Match `DB_ENCRYPT` and `DB_TRUST_CERT` to your instance. Set `JWT_SECRET` to your own random value. You can generate one with the command in the [backend environment example](server/.env.example).

Keep the default API port `4000` and `CLIENT_ORIGIN=http://localhost:5173` for local development. Vite forwards `/api` requests to Express, so leave `VITE_API_URL` blank or unset. `WORKFLOW_TIME_ZONE` is optional and defaults to `Asia/Colombo`. Keep `.env` and real credentials out of Git. [Frontend environment example](client/.env.example)

### 3. Start Surge and sign in

Use the **Quick start** commands. Demo accounts share the demo-only password documented in [seed.sql](database/seed.sql).

| Role | Demo email |
|---|---|
| Employee | `emp1@smarttime.test` through `emp9@smarttime.test` |
| Manager | `manager.alpha@smarttime.test` or `manager.beta@smarttime.test` |
| Project Manager | `pm1@smarttime.test` or `pm2@smarttime.test` |
| HR | `hr@smarttime.test` |
| Payroll | `payroll@smarttime.test` |
| Leadership | `leader@smarttime.test` |

## Where to find the code

| Area | Start here |
|---|---|
| React pages, routes, and navigation | [Pages](client/src/pages) · [App.jsx](client/src/App.jsx) · [workspaces.js](client/src/workspaces.js) |
| Login and API requests | [AuthContext.jsx](client/src/AuthContext.jsx) · [ProtectedRoute.jsx](client/src/ProtectedRoute.jsx) · [api.js](client/src/api.js) |
| Shared UI and styling | [Components](client/src/components) · [styles.css](client/src/styles.css) · [workspace.css](client/src/workspace.css) |
| Express, SQL Server, and permissions | [Startup](server/src/index.js) · [API routes](server/src/routes) · [Database connection](server/src/db.js) · [Role checks](server/src/middleware/auth.js) |
| Approvals and reports | [Workflow code](server/src/workflow) · [SQL scripts](database) · [Reporting rules](docs/reporting-workflow.md) |

React uses React Router, Vite 7, and plain CSS. Express uses JWTs and SQL Server. Employee submissions, Manager approvals, HR administration, and HR, Payroll, and Leadership reports use the live database. Project Manager analytics and Calendar/Jira suggestions use labelled sample data.

## How to test

From the project root, after installing dependencies:

~~~powershell
npm.cmd --prefix server test -- --runInBand
npm.cmd --prefix client run build
~~~

Jest mocks SQL Server. The frontend build writes to `client/dist`. CI runs both checks. The SQL integration scripts write to separate test databases and need their fixtures first. [CI](.github/workflows/ci.yml) · [Workflow test setup](docs/employee-manager-workflow.md#local-sql-verification) · [Reporting test setup](docs/reporting-workflow.md)

For a quick manual check:

1. Sign in as `emp1@smarttime.test` and submit a timesheet.
2. Sign in as `manager.alpha@smarttime.test`, open **Approval Centre**, and approve it.
3. Sign back in as the employee and check the approved status in **My Timesheets**. Payroll can also check the approved hours for the relevant pay period.

Existing HR administration and reports can still display historical leave records. The employee and manager workspaces in Sprint 1 focus on timesheets.

## If startup fails

| Symptom | Check |
|---|---|
| `ENOENT` mentions `package.json` | Run the Quick start commands from the project root. |
| Vite proxy reports `ECONNREFUSED` | Start Express and check [the API health endpoint](http://localhost:4000/api/health). |
| The API is healthy but sign-in fails | Check the SQL service, port, database login, and seeded demo account. |
| Sign-in works but pages fail to load data | Check the migration order and grants in the database named by `DB_NAME`. |

## Team workflow

Use a feature branch with the Trello card ID, such as `feature/TL-03-login`, and keep the card updated. Get approval before committing or pushing work that has been kept local. Use the team review process for authorised remote changes and leave `main` untouched. Deployment is deferred.
