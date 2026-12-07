const express = require("express");
const { authenticate, requireRole } = require("../middleware/auth");
const { query, withTransaction } = require("../db");
const { todayKey } = require("../workflow/rules");

const router = express.Router();
router.use(authenticate, requireRole("HR"));
router.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

function problem(status, message) {
  const error = new Error(message);
  error.httpStatus = status;
  throw error;
}

function handle(fn) {
  return async (req, res) => {
    try {
      await fn(req, res);
    } catch (error) {
      if (error.httpStatus) return res.status(error.httpStatus).json({ error: error.message });
      if ([2601, 2627].includes(error.number ?? error.originalError?.info?.number)) {
        return res.status(409).json({ error: "A record with these details already exists." });
      }
      console.error("HR request failed:", error.code || error.number || "unknown");
      res.status(500).json({ error: "Could not complete the HR request." });
    }
  };
}

function text(value, max, label) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    problem(400, label + " must contain between 1 and " + max + " characters.");
  }
  return value.trim();
}

function id(value) {
  if (!["number", "string"].includes(typeof value) || !/^\d+$/.test(String(value)) ||
      !Number.isInteger(Number(value)) || Number(value) < 1 || Number(value) > 2147483647) {
    problem(400, "Invalid record ID.");
  }
  return Number(value);
}

function integer(value, min, max, label) {
  if (!Number.isInteger(value) || value < min || value > max) {
    problem(400, label + " must be a whole number between " + min + " and " + max + ".");
  }
  return value;
}

function days(value, label) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 ||
      value > 366 || Math.abs(value * 10 - Math.round(value * 10)) > 1e-7) {
    problem(400, label + " must be between 0 and 366 with at most one decimal place.");
  }
  return value;
}

function year(value) {
  if (value === undefined) return new Date().getUTCFullYear();
  if (!["number", "string"].includes(typeof value) || !/^\d{4}$/.test(String(value))) problem(400, "Enter a four-digit year.");
  return integer(Number(value), 1900, 9998, "Year");
}

function date(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number(value.slice(0, 4)) < 1900) {
    problem(400, "Enter a valid holiday date.");
  }
  const parsed = new Date(value + "T00:00:00Z");
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    problem(400, "Enter a valid holiday date.");
  }
  return value;
}

function missing(rows) {
  if (!rows.length) problem(404, "Record not found.");
  return rows[0];
}

// Recheck the current role for writes, and commit the business record together with its audit entry.
async function auditedChange(actor, action, entityType, change) {
  return withTransaction(async (execute) => {
    const access = await execute(
      "SELECT u.UserId FROM dbo.Users u JOIN dbo.Roles r ON r.RoleId = u.RoleId WHERE u.UserId = @actor AND u.IsActive = 1 AND r.RoleName = N'HR'",
      { actor },
    );
    if (!access.length) problem(403, "An active HR account is required.");
    const { record, detail } = await change(execute);
    await execute(
      "INSERT dbo.AuditLog (ActorId, Action, EntityType, EntityId, Detail) VALUES (@actor, @action, @entityType, @entityId, @detail)",
      { actor, action, entityType, entityId: record.id, detail },
    );
    return record;
  });
}

const policyColumns = "LeaveTypeId AS id, TypeName AS name, AnnualDays AS annualDays, NoticeDays AS noticeDays, MaxConsecutive AS maxConsecutive";
const holidayColumns = "HolidayId AS id, Name AS name, CONVERT(char(10), HolidayDate, 23) AS date";
const balanceOutput = "inserted.BalanceId AS id, inserted.Entitled AS entitled, inserted.Used AS used, inserted.Pending AS pending";
const peopleColumns = "u.UserId AS id, u.FullName AS name, u.Email AS email, r.RoleName AS role, t.TeamName AS team, u.IsActive AS active";
const peopleJoin = "FROM dbo.Users u JOIN dbo.Roles r ON r.RoleId = u.RoleId LEFT JOIN dbo.Teams t ON t.TeamId = u.TeamId";
const balanceRows = [
  "SELECT b.BalanceId AS id, b.UserId AS employeeId, u.FullName AS employee, t.TeamName AS team,",
  "b.LeaveTypeId AS policyId, l.TypeName AS policy, b.Year AS year, b.Entitled AS entitled,",
  "b.Used AS used, b.Pending AS pending, b.Entitled - b.Used - b.Pending AS remaining",
  "FROM dbo.LeaveBalances b JOIN dbo.Users u ON u.UserId = b.UserId",
  "LEFT JOIN dbo.Teams t ON t.TeamId = u.TeamId JOIN dbo.LeaveTypes l ON l.LeaveTypeId = b.LeaveTypeId",
].join(" ");
const historyRows = [
  "SELECT q.LeaveRequestId AS id, u.UserId AS employeeId, u.FullName AS employee, t.TeamName AS team,",
  "l.TypeName AS policy, CONVERT(char(10), q.StartDate, 23) AS start,",
  "CONVERT(char(10), q.EndDate, 23) AS [end], q.Hours AS hours, q.Status AS status",
  "FROM dbo.LeaveRequests q JOIN dbo.Users u ON u.UserId = q.UserId",
  "LEFT JOIN dbo.Teams t ON t.TeamId = u.TeamId JOIN dbo.LeaveTypes l ON l.LeaveTypeId = q.LeaveTypeId",
].join(" ");
const adminAudit = "EntityType IN (N'LeaveType', N'Holiday', N'LeaveBalance')";

function policyBody(body = {}) {
  return {
    name: text(body.name, 50, "Policy name"),
    annualDays: days(body.annualDays, "Annual entitlement"),
    noticeDays: integer(body.noticeDays, 0, 366, "Notice days"),
    maxConsecutive: body.maxConsecutive === null ? null : integer(body.maxConsecutive, 1, 366, "Maximum consecutive days"),
  };
}

function holidayBody(body = {}) {
  return { name: text(body.name, 100, "Holiday name"), holidayDate: date(body.date) };
}

async function requireReportingHr(actor) {
  const active = await query(
    "SELECT u.UserId FROM dbo.Users u JOIN dbo.Roles r ON r.RoleId = u.RoleId" +
    " WHERE u.UserId = @actor AND u.IsActive = 1 AND r.RoleName = N'HR'", { actor },
  );
  if (!active.length) problem(403, "An active HR account is required.");
}

// Approved totals use the days leave was taken. History keeps the original dates and start year.
const reportLeaveScope = [
  "FROM dbo.ReportingLeaveFacts d JOIN dbo.Users u ON u.UserId = d.UserId",
  "JOIN dbo.LeaveTypes l ON l.LeaveTypeId = d.LeaveTypeId",
  "WHERE COALESCE(d.WorkDate,d.EndDate) >= CONVERT(date,@startDate,23)",
  " AND COALESCE(d.WorkDate,d.StartDate) < CONVERT(date,@endDate,23)",
  " AND (@teamId IS NULL OR u.TeamId = @teamId) AND (@policyId IS NULL OR d.LeaveTypeId = @policyId)",
].join(" ");

const reportDistribution = "SELECT l.TypeName AS policy, SUM(d.ApprovedLeaveHours) AS hours " +
  reportLeaveScope + " AND d.ApprovedLeaveHours > 0 GROUP BY l.TypeName ORDER BY hours DESC";

router.get("/overview", handle(async (req, res) => {
  await requireReportingHr(req.user.id);
  const today = todayKey();
  const year = Number(today.slice(0, 4));
  const scope = { today, year, startDate: year + "-01-01", endDate: (year + 1) + "-01-01", teamId: null, policyId: null };
  const [counts, distribution, balances] = await Promise.all([
    query([
      "SELECT (SELECT COUNT(*) FROM dbo.Users u JOIN dbo.Roles r ON r.RoleId = u.RoleId",
      " WHERE u.IsActive = 1 AND r.RoleName = N'Employee') AS employees,",
      "(SELECT COUNT(*) FROM dbo.LeaveTypes) AS policies,",
      "(SELECT COUNT(DISTINCT d.UserId) FROM dbo.ReportingLeaveFacts d JOIN dbo.Users u ON u.UserId = d.UserId",
      " JOIN dbo.Roles r ON r.RoleId = u.RoleId",
      " WHERE u.IsActive = 1 AND r.RoleName = N'Employee' AND d.ApprovedLeaveHours > 0 AND d.WorkDate = CONVERT(date,@today,23)) AS onLeave,",
      "(SELECT COUNT(*) FROM dbo.AuditLog WHERE EntityType = N'LeaveType' AND CreatedAt >= DATEADD(day, -30, SYSUTCDATETIME())) AS policyUpdates",
    ].join(" "), { today }),
    query(reportDistribution, scope),
    query(balanceRows.replace("SELECT ", "SELECT TOP (6) ") + " WHERE b.Year = @year AND u.IsActive = 1 ORDER BY u.FullName, l.TypeName", { year }),
  ]);
  res.json({ counts: counts[0], distribution, balances, today });
}));

router.get("/employees", handle(async (req, res) => {
  const search = req.query.search === undefined ? "" : text(req.query.search, 150, "Search");
  const employees = await query("SELECT " + peopleColumns + " " + peopleJoin +
    " WHERE @search = '' OR CHARINDEX(@search, u.FullName) > 0 OR CHARINDEX(@search, u.Email) > 0 OR CHARINDEX(@search, ISNULL(t.TeamName, '')) > 0 ORDER BY u.FullName, u.UserId", { search });
  res.json({ employees });
}));

router.get("/employees/:id", handle(async (req, res) => {
  const employeeId = id(req.params.id);
  const employee = missing(await query("SELECT " + peopleColumns + " " + peopleJoin + " WHERE u.UserId = @employeeId", { employeeId }));
  const [balances, history] = await Promise.all([
    query(balanceRows + " WHERE b.UserId = @employeeId ORDER BY b.Year DESC, l.TypeName", { employeeId }),
    query(historyRows + " WHERE q.UserId = @employeeId ORDER BY q.StartDate DESC, q.LeaveRequestId DESC", { employeeId }),
  ]);
  res.json({ employee, balances, history });
}));

router.get("/policies", handle(async (_req, res) => {
  res.json({ policies: await query("SELECT " + policyColumns + " FROM dbo.LeaveTypes ORDER BY TypeName") });
}));

router.post("/policies", handle(async (req, res) => {
  const draft = policyBody(req.body);
  const record = await auditedChange(req.user.id, "LeavePolicyCreated", "LeaveType", async (execute) => {
    const created = missing(await execute(
      "INSERT dbo.LeaveTypes (TypeName, AnnualDays, NoticeDays, MaxConsecutive) OUTPUT inserted.LeaveTypeId AS id VALUES (@name, @annualDays, @noticeDays, @maxConsecutive)", draft));
    return { record: { ...created, ...draft }, detail: draft.name + " · annual entitlement " + draft.annualDays + " days" };
  });
  res.status(201).json({ record });
}));

router.put("/policies/:id", handle(async (req, res) => {
  const policyId = id(req.params.id);
  const draft = policyBody(req.body);
  const record = await auditedChange(req.user.id, "LeavePolicyUpdated", "LeaveType", async (execute) => {
    const updated = missing(await execute(
      "UPDATE dbo.LeaveTypes SET TypeName = @name, AnnualDays = @annualDays, NoticeDays = @noticeDays, MaxConsecutive = @maxConsecutive OUTPUT inserted.LeaveTypeId AS id WHERE LeaveTypeId = @policyId",
      { ...draft, policyId }));
    return { record: { ...updated, ...draft }, detail: draft.name + " · annual entitlement " + draft.annualDays + " days" };
  });
  res.json({ record });
}));

router.get("/holidays", handle(async (_req, res) => {
  res.json({ holidays: await query("SELECT " + holidayColumns + " FROM dbo.Holidays ORDER BY HolidayDate") });
}));

router.post("/holidays", handle(async (req, res) => {
  const draft = holidayBody(req.body);
  const record = await auditedChange(req.user.id, "HolidayCreated", "Holiday", async (execute) => {
    const created = missing(await execute(
      "INSERT dbo.Holidays (Name, HolidayDate) OUTPUT inserted.HolidayId AS id VALUES (@name, CONVERT(date, @holidayDate, 23))", draft));
    return { record: { ...created, name: draft.name, date: draft.holidayDate }, detail: draft.holidayDate + " · " + draft.name };
  });
  res.status(201).json({ record });
}));

router.put("/holidays/:id", handle(async (req, res) => {
  const holidayId = id(req.params.id);
  const draft = holidayBody(req.body);
  const record = await auditedChange(req.user.id, "HolidayUpdated", "Holiday", async (execute) => {
    const updated = missing(await execute(
      "UPDATE dbo.Holidays SET Name = @name, HolidayDate = CONVERT(date, @holidayDate, 23) OUTPUT inserted.HolidayId AS id WHERE HolidayId = @holidayId",
      { ...draft, holidayId }));
    return { record: { ...updated, name: draft.name, date: draft.holidayDate }, detail: draft.holidayDate + " · " + draft.name };
  });
  res.json({ record });
}));

router.get("/balances", handle(async (req, res) => {
  const selectedYear = year(req.query.year);
  const balances = await query(balanceRows + " WHERE b.Year = @year ORDER BY u.FullName, l.TypeName", { year: selectedYear });
  res.json({ balances, year: selectedYear });
}));

router.post("/balances", handle(async (req, res) => {
  const body = req.body || {};
  const input = {
    employeeId: id(body.employeeId), policyId: id(body.policyId), year: year(body.year),
    entitled: days(body.entitled, "Entitlement"),
  };
  const reason = text(body.reason, 250, "Reason");
  const record = await auditedChange(req.user.id, "LeaveBalanceAssigned", "LeaveBalance", async (execute) => {
    const created = missing(await execute(
      "INSERT dbo.LeaveBalances (UserId, LeaveTypeId, Year, Entitled) OUTPUT " + balanceOutput +
      " SELECT u.UserId, l.LeaveTypeId, @year, @entitled FROM dbo.Users u CROSS JOIN dbo.LeaveTypes l WHERE u.UserId = @employeeId AND u.IsActive = 1 AND l.LeaveTypeId = @policyId",
      input));
    return { record: created, detail: "Entitlement assigned: " + input.entitled + " days · " + reason };
  });
  res.status(201).json({ record });
}));

router.put("/balances/:id", handle(async (req, res) => {
  const balanceId = id(req.params.id);
  const body = req.body || {};
  const entitled = days(body.entitled, "Entitlement");
  const reason = text(body.reason, 250, "Reason");
  const record = await auditedChange(req.user.id, "LeaveBalanceAdjusted", "LeaveBalance", async (execute) => {
    const rows = await execute(
      "UPDATE dbo.LeaveBalances SET Entitled = @entitled OUTPUT " + balanceOutput +
      ", deleted.Entitled AS previousEntitled WHERE BalanceId = @balanceId AND @entitled >= Used + Pending",
      { balanceId, entitled });
    if (!rows.length) {
      missing(await execute("SELECT BalanceId AS id FROM dbo.LeaveBalances WHERE BalanceId = @balanceId", { balanceId }));
      problem(409, "Entitlement cannot be below the used and pending balance.");
    }
    const updated = rows[0];
    return { record: updated, detail: updated.previousEntitled + " → " + updated.entitled + " days · " + reason };
  });
  res.json({ record });
}));

router.get("/audit", handle(async (_req, res) => {
  const entries = await query(
    "SELECT TOP (100) a.AuditId AS id, a.Action AS action, a.EntityType AS entity, a.EntityId AS entityId," +
    " a.Detail AS detail, a.CreatedAt AS timestamp, a.ActorId AS actorId, u.FullName AS actor" +
    " FROM dbo.AuditLog a LEFT JOIN dbo.Users u ON u.UserId = a.ActorId WHERE a." + adminAudit +
    " ORDER BY a.CreatedAt DESC, a.AuditId DESC");
  res.json({ entries });
}));

router.get("/reports", handle(async (req, res) => {
  const selectedYear = year(req.query.year);
  const teamId = req.query.team === undefined ? null : id(req.query.team);
  const policyId = req.query.policy === undefined ? null : id(req.query.policy);
  const params = { year: selectedYear, teamId, policyId, startDate: selectedYear + "-01-01", endDate: (selectedYear + 1) + "-01-01" };
  await requireReportingHr(req.user.id);
  const [balances, history, teams, policies, distribution, issues, workingTime] = await Promise.all([
    query(balanceRows + " WHERE b.Year = @year AND (@teamId IS NULL OR u.TeamId = @teamId) AND (@policyId IS NULL OR b.LeaveTypeId = @policyId) ORDER BY u.FullName, l.TypeName", params),
    query(historyRows + " WHERE q.StartDate >= CONVERT(date, @startDate, 23) AND q.StartDate < CONVERT(date, @endDate, 23) AND (@teamId IS NULL OR u.TeamId = @teamId) AND (@policyId IS NULL OR q.LeaveTypeId = @policyId) ORDER BY q.StartDate DESC, q.LeaveRequestId DESC", params),
    query("SELECT TeamId AS id, TeamName AS name FROM dbo.Teams ORDER BY TeamName"),
    query("SELECT LeaveTypeId AS id, TypeName AS name FROM dbo.LeaveTypes ORDER BY TypeName"),
    query(reportDistribution, params),
    query("SELECT COUNT(DISTINCT d.LeaveRequestId) AS requests " + reportLeaveScope + " AND d.Issue IS NOT NULL", params),
    query([
      "SELECT u.UserId AS employeeId,u.FullName AS employee,t.TeamName AS team,",
      "SUM(v.ReportableHours) AS hours,SUM(v.HeldWorkHours) AS heldWorkHours,SUM(v.HolidayWorkHours) AS holidayWorkHours",
      "FROM dbo.ReportingWorkDays v JOIN dbo.Users u ON u.UserId = v.UserId LEFT JOIN dbo.Teams t ON t.TeamId = u.TeamId",
      "WHERE v.WorkDate >= CONVERT(date,@startDate,23) AND v.WorkDate < CONVERT(date,@endDate,23)",
      " AND (@teamId IS NULL OR u.TeamId = @teamId) AND (v.ReportableHours > 0 OR v.HeldWorkHours > 0)",
      "GROUP BY u.UserId,u.FullName,t.TeamName ORDER BY u.FullName,u.UserId",
    ].join(" "), params),
  ]);
  res.json({ year: selectedYear, balances, history, teams, policies, distribution, leaveIssues: issues[0]?.requests ?? 0, workingTime });
}));

module.exports = router;
