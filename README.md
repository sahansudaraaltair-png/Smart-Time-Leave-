# Smart Time & Leave

Web app for timesheets and leave (COMP50074 group project).
**Stack:** React (Vite) · Node.js + Express · SQL Server (MSSQL) · JWT login · Jest · Trello · GitHub.

## Folder map
| Folder | What lives there |
|---|---|
| `client/` | React frontend (what users see) |
| `server/` | Express API (the rules and database access) |
| `database/` | `schema.sql` (tables) and `seed.sql` (demo data) |
| `docs/` | UML, UI designs, test evidence, handover notes |
| `.github/workflows/` | CI: runs tests on every pull request |

## Run it on your computer
You need **Node.js 20+**, **Git** and **SQL Server** (Express edition, or Docker: see below).

1. **Database.** Create an empty database called `SmartTimeLeave`, then run `database/schema.sql` followed by `database/seed.sql`
   (use Azure Data Studio or SSMS). Docker option:
   `docker run -e ACCEPT_EULA=Y -e MSSQL_SA_PASSWORD="ChangeMe_Strong1!" -p 1433:1433 -d mcr.microsoft.com/mssql/server:2022-latest`
2. **Server.**
   ```
   cd server
   cp .env.example .env     # then edit .env (DB password, JWT_SECRET)
   npm install
   npm run dev              # http://localhost:4000/api/health
   ```
3. **Client.**
   ```
   cd client
   npm install
   npm run dev              # http://localhost:5173
   ```
4. **Log in** with `hr@smarttime.test` / `Password123!`. Other demo users: `manager.alpha@`, `manager.beta@`, `pm1@`, `pm2@`, `payroll@`, `leader@`, `emp1@`…`emp9@` (all `@smarttime.test`, same password).

## Tests
`cd server && npm test` (no database needed; the DB is faked in tests).

## Team rules
- Never commit `.env`. Never push directly to `main`; open a pull request and get one review.
- Branch names start with the Trello card ID: `feature/TL-03-login`. Put the ID in commit messages too.
- Move your Trello card as you work: Stories → To Do → In Progress → Testing → Done.

## API so far
| Method & path | Who | Purpose |
|---|---|---|
| `GET /api/health` | anyone | Is the API alive? |
| `POST /api/auth/login` | anyone | Email + password → JWT |
| `GET /api/auth/me` | logged in | Who am I? |
| `GET /api/hr/ping` | HR only | Example of a role-protected route |

## Hosting
_(Fill in when deployed: frontend URL, API URL, where the database is, which env variables are set.)_
