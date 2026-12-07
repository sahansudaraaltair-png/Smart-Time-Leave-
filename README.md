# Surge Smart Time & Leave Assistant

Surge is a timesheet and leave application for the COMP50074 group project. The frontend uses React, React Router, Vite 7, and plain CSS. The backend uses Node.js, Express, JWT authentication, and SQL Server. Employee submissions and Manager approvals are live, along with HR administration and HR, Payroll, and Leadership reporting. Project Manager analytics and Calendar/Jira suggestions use labelled sample data.

## Main files

| Start here | What it does |
|---|---|
| [client/src/main.jsx](client/src/main.jsx), [App.jsx](client/src/App.jsx), [workspaces.js](client/src/workspaces.js) | Starts React, defines page URLs and role guards, and supplies sidebar labels and breadcrumbs. |
| [client/src/AuthContext.jsx](client/src/AuthContext.jsx), [ProtectedRoute.jsx](client/src/ProtectedRoute.jsx), [api.js](client/src/api.js) | Restores the browser session, controls which pages open, and sends the token with API requests. Express enforces API access. |
| [client/src/components](client/src/components), [styles.css](client/src/styles.css), [workspace.css](client/src/workspace.css) | Shared shell, navigation, reusable UI, colours, and responsive layouts. |
| [client/src/pages](client/src/pages) | Login, the role-based overview, and separate Employee, Manager, Project Manager, HR, Payroll, and Leadership pages. |
| [server/src/index.js](server/src/index.js), [app.js](server/src/app.js), [db.js](server/src/db.js) | Loads environment settings, mounts the API, and opens the SQL Server connection pool. |
| [server/src/routes](server/src/routes), [middleware/auth.js](server/src/middleware/auth.js), [workflow](server/src/workflow) | Auth and role-specific APIs, server-side permission checks, and timesheet and leave transactions. |
| [database](database), [server/tests](server/tests), [.github/workflows/ci.yml](.github/workflows/ci.yml) | SQL setup scripts, automated tests, and CI. |

During development, React requests `/api/...` through Vite. Vite forwards it to Express on port `4000`. Express checks the role and record access for the endpoint and queries SQL Server. [Vite proxy](client/vite.config.js) · [Express route mounts](server/src/app.js)

## Set up in VS Code on Windows

### 1. Open the repository root

In VS Code, choose **File → Open Folder** and open the folder containing this README and the `client`, `server`, and `database` directories. Open **Terminal → New Terminal** and use PowerShell. If `npm` looks for `package.json` in a parent folder, return to the repository root before changing into `client` or `server`.

Install Git, Node.js with npm, and SQL Server Express. Use SQL Server Management Studio (SSMS) to run the SQL scripts. The locked Vite version requires Node **20.19+ within the 20.x series** or **22.12+**.

~~~powershell
Get-Location
node --version
npm.cmd --version
git status --short --branch
~~~

### 2. Prepare the local SQL Server database

Use an existing Surge database if you have one. In SSMS, check which database the backend is configured to use in `server/.env`. **Run `schema.sql` and `seed.sql` only on a new, empty database. `schema.sql` drops existing tables.**

| Database state | Run these scripts in SSMS with the intended database selected |
|---|---|
| New, empty local database, for example `SmartTimeLeave` | [schema.sql](database/schema.sql) → [seed.sql](database/seed.sql) → [payroll-timesheet-view.sql](database/payroll-timesheet-view.sql) → [workflow.sql](database/workflow.sql) → [reporting.sql](database/reporting.sql) |
| Existing Surge database missing the newer views or workflow support | Check which objects are present and apply the missing additive scripts in this order: [payroll-timesheet-view.sql](database/payroll-timesheet-view.sql) → [workflow.sql](database/workflow.sql) → [reporting.sql](database/reporting.sql). |

The app uses SQL Server authentication over TCP. Use the actual address and port of your local Express instance. If Express uses a dynamic port, either enter that port in `DB_PORT` or configure a fixed local port. The examples use `127.0.0.1:1433`.

Use a dedicated SQL login for the app. Create it in SSMS under **Security → Logins**, or reuse the existing local application login. After applying the scripts, run this example as the database owner in the **selected Surge database**. Replace `SurgeLocalApp` with your actual login and database user name. For an existing setup, keep its mapping and apply only the missing permissions.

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

The workflow role grants access to the workflow and reporting views and the audit operations. The app does not need direct access to `TimesheetEntries`. [Workflow migration](database/workflow.sql) · [Reporting migration](database/reporting.sql)

### 3. Configure and start the API

From the repository root, run the following in the first VS Code terminal. The copy step preserves any existing `server/.env`. `npm ci` installs the versions in the lockfile and is needed for a fresh checkout or when the lockfile changes.

~~~powershell
Set-Location server
if (-not (Test-Path -LiteralPath '.env')) {
    Copy-Item -LiteralPath '.env.example' -Destination '.env'
}
npm.cmd ci
~~~

Before starting the API, open `server/.env` and fill in the values for your machine. The app's database login and the demo users' website logins are separate.

| Variables | Local setting |
|---|---|
| `DB_SERVER`, `DB_PORT`, `DB_NAME` | Local SQL Server host, TCP port, and the database selected in SSMS. |
| `DB_USER`, `DB_PASSWORD` | Your local application SQL login and its password. |
| `DB_ENCRYPT`, `DB_TRUST_CERT` | The local example uses `false` and `true`. Match the connection settings of your local SQL Server. |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Your own random signing secret and token lifetime. The example uses `8h` for the lifetime. |
| `PORT`, `CLIENT_ORIGIN` | Use `4000` and `http://localhost:5173` with the existing Vite proxy. |
| `WORKFLOW_TIME_ZONE` | Optional. The workflow defaults to `Asia/Colombo`. |

To generate a secret for a fresh environment, run `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` and paste the result into your local `.env`. Keep `.env` and real credentials out of Git. [Backend example](server/.env.example)

~~~powershell
npm.cmd run dev
~~~

This starts Express and reloads it when backend files change. Check [the API health endpoint](http://localhost:4000/api/health). A successful response shows that Express is running. Signing in also checks that Express can query SQL Server.

### 4. Start the frontend

Open a **second** VS Code terminal at the repository root. Keep the API terminal running.

~~~powershell
Set-Location client
npm.cmd ci
npm.cmd run dev
~~~

Open [http://localhost:5173](http://localhost:5173). Leave `VITE_API_URL` unset or blank for local development so requests use the built-in proxy. If Vite switches to another port, free port `5173` or update `CLIENT_ORIGIN` to match the URL you use. [Frontend example](client/.env.example)

### 5. Sign in and try the workflow

For seeded demo accounts, use the domains shown below and the shared **demo-only** password documented in [seed.sql](database/seed.sql).

| Role | Demo email |
|---|---|
| Employee | `emp1@smarttime.test` through `emp9@smarttime.test` |
| Manager | `manager.alpha@smarttime.test` or `manager.beta@smarttime.test` |
| Project Manager | `pm1@smarttime.test` or `pm2@smarttime.test` |
| HR | `hr@smarttime.test` |
| Payroll | `payroll@smarttime.test` |
| Leadership | `leader@smarttime.test` |

For a manual check, sign in as `emp1@smarttime.test`, enter time for an eligible week or submit an eligible leave date, and sign out. Sign in as `manager.alpha@smarttime.test` and open **Approval Centre** to review the submission. Then check Employee **Leave History**, Manager **Team Calendar**, and the relevant HR, Payroll or Leadership report. The original seed assigns leave balances for **2026**. For a different year, assign a balance from HR before submitting leave. [Employee and Manager workflow](docs/employee-manager-workflow.md) · [Reporting rules](docs/reporting-workflow.md)

## Run tests and the production build

With dependencies already installed, run these commands in separate terminals opened at the repository root.

~~~powershell
Set-Location server
npm.cmd test -- --runInBand
~~~

~~~powershell
Set-Location client
npm.cmd run build
~~~

Jest mocks SQL Server, so these server tests work without a database. The frontend build writes the production bundle to `client/dist`. CI runs Jest and the build. Real SQL integration tests have separate, named local databases and write test data there. Follow the relevant fixture setup before running either script. [CI](.github/workflows/ci.yml) · [Workflow integration test](docs/employee-manager-workflow.md#local-sql-verification) · [Reporting integration test](docs/reporting-workflow.md)

## Common startup issues

| Symptom | Check |
|---|---|
| `ENOENT` mentions `package.json` | Run `Get-Location` and switch into the correct `server` or `client` folder. |
| Vite proxy error `ECONNREFUSED` | Start Express and confirm `/api/health` responds on port `4000`. |
| Health responds but sign-in fails | Check the SQL Server service, TCP port, login, database name, and seeded account. |
| Sign-in works but a workspace fails to load data | Verify the workflow and reporting scripts and login permissions in the same database named in `DB_NAME`. |

## Team workflow

Keep credentials out of Git and use a separate feature branch. The team's usual branch naming convention includes the Trello card ID, for example `feature/TL-03-login`. Move your card through the agreed Trello stages. Keep local work uncommitted and unpushed unless authorised, and follow the team's review process for any approved remote work. Deployment is deferred.
