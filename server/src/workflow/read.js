const { fail, add, weekOf } = require("./rules");

const employeeScope = "u.UserId = @actor";
const managerScope = "u.ManagerId = @actor";
const activeEmployee = "u.IsActive = 1 AND role.RoleName = N'Employee'";
const userJoin = "JOIN dbo.Users u ON u.UserId = q.UserId JOIN dbo.Roles role ON role.RoleId = u.RoleId";

async function actorRole(run, actor, role, lock = false) {
  const rows = await run(
    "SELECT t.TeamName AS team FROM dbo.Users u " + (lock ? "WITH (HOLDLOCK) " : "") +
    "JOIN dbo.Roles r ON r.RoleId = u.RoleId LEFT JOIN dbo.Teams t ON t.TeamId = u.TeamId " +
    "WHERE u.UserId = @actor AND u.IsActive = 1 AND r.RoleName = @role",
    { actor, role },
  );
  if (!rows.length) fail(403, "An active " + role + " account is required.");
  return rows[0];
}

// Serialize writes for one employee so concurrent operations cannot decide a timesheet twice.
async function lockEmployee(run, employee) {
  const [lock] = await run(
    "DECLARE @code int; EXEC @code = sys.sp_getapplock @Resource = @resource, @LockMode = 'Exclusive'," +
    " @LockOwner = 'Transaction', @LockTimeout = 5000; SELECT @code AS code;",
    { resource: "surge-workflow-user-" + employee },
  );
  if (lock.code < 0) fail(409, "Another request is updating these records. Try again.");
}

function holidays(run) {
  return run("SELECT CONVERT(char(10), HolidayDate, 23) AS date, Name AS name FROM dbo.Holidays ORDER BY HolidayDate");
}

function workRows(run, actor, manager) {
  return run(
    "SELECT q.TimesheetId AS recordId, q.UserId AS memberId, CONVERT(char(10), q.WeekStart, 23) AS week," +
    " q.Status AS status, CONVERT(char(10), e.WorkDate, 23) AS date, MAX(CASE WHEN e.IsConfirmed = 0 THEN 1 ELSE 0 END) AS unconfirmed," +
    " SUM(CASE WHEN e.IsConfirmed = 1 AND e.Source <> N'Leave' THEN e.Hours ELSE 0 END) AS hours," +
    " SUM(CASE WHEN e.IsConfirmed = 1 AND e.Source <> N'Leave' AND (e.Source <> N'Manual' OR e.ProjectId IS NOT NULL OR e.HasNote = 1)" +
    " THEN e.Hours ELSE 0 END) AS protectedHours, a.Detail AS comment" +
    " FROM dbo.Timesheets q " + userJoin +
    " LEFT JOIN dbo.WorkflowTimeEntries e ON e.TimesheetId = q.TimesheetId" +
    " OUTER APPLY (SELECT TOP (1) Detail FROM dbo.AuditLog log WHERE log.EntityType = N'Timesheet'" +
    " AND log.EntityId = q.TimesheetId AND log.Action IN (N'TimesheetApproved',N'TimesheetRejected') ORDER BY log.AuditId DESC) a" +
    " WHERE " + activeEmployee + " AND " + (manager ? managerScope + " AND q.Status <> N'Draft'" : employeeScope) +
    " GROUP BY q.TimesheetId, q.UserId, q.WeekStart, q.Status, e.WorkDate, a.Detail",
    { actor },
  );
}

function sheetModels(rows) {
  const result = new Map();
  for (const row of rows) {
    if (!result.has(row.recordId)) {
      result.set(row.recordId, {
        id: "timesheet-" + row.recordId, recordId: row.recordId, memberId: String(row.memberId),
        start: row.week, end: add(row.week, 6), status: row.status, type: "Timesheet",
        comment: row.comment, hours: 0, unconfirmed: false, entries: [],
      });
    }
    const sheet = result.get(row.recordId);
    sheet.unconfirmed ||= Boolean(row.unconfirmed);
    if (row.date) {
      if (row.date < sheet.start || row.date > sheet.end) sheet.invalid = true;
      sheet.hours += Number(row.hours);
      sheet.entries.push({ date: row.date, hours: Number(row.hours), protectedHours: Number(row.protectedHours) });
    }
  }
  return [...result.values()];
}

async function employeeWorkspace(run, actor, today, week) {
  const [calendar, timesheets] = await Promise.all([holidays(run), workRows(run, actor, false)]);
  const sheets = sheetModels(timesheets);
  return { today, week, sheet: sheets.find(sheet => sheet.start === week) || null, holidays: calendar };
}

async function managerWorkspace(run, actor, account, today) {
  const [members, calendar, timesheets] = await Promise.all([
    run(
      "SELECT CONVERT(varchar(12),u.UserId) AS id, u.FullName AS name FROM dbo.Users u" +
      " JOIN dbo.Roles role ON role.RoleId = u.RoleId WHERE " + activeEmployee + " AND " + managerScope +
      " ORDER BY u.FullName",
      { actor },
    ),
    holidays(run),
    workRows(run, actor, true),
  ]);
  const scoped = new Set(members.map(member => member.id));
  const sheets = sheetModels(timesheets).filter(sheet => scoped.has(sheet.memberId));
  const weekStart = weekOf(today);
  return {
    team: account.team || "Direct reports", today, weekStart, weekEnd: add(weekStart, 6),
    nextWeekStart: add(weekStart, 7), nextWeekEnd: add(weekStart, 11),
    members: members.map(member => ({ ...member, planned: 40 })), holidays: calendar,
    // Managers receive sheet totals. Individual entries stay in the employee view.
    requests: sheets.map(({ entries, ...sheet }) => sheet),
  };
}

module.exports = { actorRole, lockEmployee, holidays, employeeWorkspace, managerWorkspace };
