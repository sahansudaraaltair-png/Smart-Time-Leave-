const { fail, add, optionalText } = require("./rules");
const { actorRole, lockEmployee } = require("./read");

async function audit(run, actor, action, entity, record, detail = "") {
  await run("INSERT dbo.AuditLog (ActorId, Action, EntityType, EntityId, Detail) VALUES (@actor, @action, @entity, @record, @detail)",
    { actor, action, entity, record, detail });
}

async function ownerForDecision(run, actor, record) {
  const [owner] = await run(
    "SELECT q.UserId AS employee FROM dbo.Timesheets q JOIN dbo.Users u ON u.UserId = q.UserId" +
    " JOIN dbo.Roles r ON r.RoleId = u.RoleId WHERE q.TimesheetId = @record" +
    " AND u.ManagerId = @actor AND u.IsActive = 1 AND r.RoleName = N'Employee'",
    { record, actor },
  );
  if (!owner) fail(404, "Record not found.");
  await lockEmployee(run, owner.employee);
  // Recheck the direct-report assignment after locking in case it changed while we waited.
  const [current] = await run(
    "SELECT u.UserId AS employee FROM dbo.Users u WITH (HOLDLOCK) JOIN dbo.Roles r ON r.RoleId = u.RoleId" +
    " WHERE u.UserId = @employee AND u.ManagerId = @actor AND u.IsActive = 1 AND r.RoleName = N'Employee'",
    { employee: owner.employee, actor },
  );
  if (!current) fail(404, "Record not found.");
  return current.employee;
}

async function submitTimesheet(run, actor, week, hours) {
  await actorRole(run, actor, "Employee", true);
  await lockEmployee(run, actor);
  const [existing] = await run(
    "SELECT TimesheetId AS id, Status AS status FROM dbo.Timesheets WITH (UPDLOCK,HOLDLOCK)" +
    " WHERE UserId = @actor AND WeekStart = CONVERT(date,@week,23)", { actor, week },
  );
  if (existing && !["Draft", "Rejected"].includes(existing.status)) fail(409, "This week is already submitted or approved.");
  let record = existing?.id;
  if (existing) {
    const entries = await run(
      "SELECT CONVERT(char(10),WorkDate,23) AS date, Hours AS hours, Source AS source, IsConfirmed AS confirmed," +
      " ProjectId AS project, HasNote AS hasNote FROM dbo.WorkflowTimeEntries WHERE TimesheetId = @record",
      { record },
    );
    // Subtract preserved project, noted and linked work from the submitted daily totals before replacing plain manual entries.
    for (const entry of entries) {
      const index = Math.round((Date.parse(entry.date) - Date.parse(week)) / 86400000);
      if (index < 0 || index >= 7 || !entry.confirmed) {
        fail(409, "This existing sheet has unresolved entries. Ask your team to review it before submitting.");
      }
      if (entry.source !== "Leave" && (entry.source !== "Manual" || entry.project !== null || entry.hasNote)) {
        hours[index] = Math.round((hours[index] - Number(entry.hours)) * 10) / 10;
      }
    }
    if (hours.some(value => value < 0)) {
      fail(409, "The total cannot be below confirmed project, noted, or linked time already recorded for a day.");
    }
    await run("DELETE dbo.WorkflowManualTime WHERE TimesheetId = @record", { record });
    await run("UPDATE dbo.Timesheets SET Status = N'Submitted' WHERE TimesheetId = @record AND UserId = @actor", { record, actor });
  } else {
    [{ id: record }] = await run(
      "INSERT dbo.Timesheets (UserId, WeekStart, Status) OUTPUT INSERTED.TimesheetId AS id" +
      " VALUES (@actor,CONVERT(date,@week,23),N'Submitted')", { actor, week },
    );
  }
  for (const [index, value] of hours.entries()) {
    if (value > 0) {
      await run(
        "INSERT dbo.WorkflowManualTime (TimesheetId, WorkDate, Hours, Source, IsConfirmed)" +
        " VALUES (@record,CONVERT(date,@date,23),@value,N'Manual',1)",
        { record, date: add(week, index), value },
      );
    }
  }
  await audit(run, actor, "TimesheetSubmitted", "Timesheet", record);
  return record;
}

async function decideTimesheet(run, actor, record, status, comment) {
  await actorRole(run, actor, "Manager", true);
  const employee = await ownerForDecision(run, actor, record);
  const [sheet] = await run(
    "SELECT TimesheetId AS id, Status AS status FROM dbo.Timesheets WITH (UPDLOCK,HOLDLOCK)" +
    " WHERE TimesheetId = @record AND UserId = @employee", { record, employee },
  );
  if (!sheet || sheet.status === "Draft") fail(404, "Record not found.");
  if (sheet.status !== "Submitted") fail(409, "This timesheet has already been decided.");
  if (status === "Approved") {
    const [facts] = await run(
      "SELECT MAX(CASE WHEN IsConfirmed = 0 THEN 1 ELSE 0 END) AS unconfirmed," +
      " MAX(CASE WHEN WorkDate < WeekStart OR WorkDate >= DATEADD(day,7,WeekStart) THEN 1 ELSE 0 END) AS invalid," +
      " SUM(CASE WHEN IsConfirmed = 1 AND Source <> N'Leave' THEN Hours ELSE 0 END) AS hours" +
      " FROM dbo.WorkflowTimeEntries e JOIN dbo.Timesheets t ON t.TimesheetId = e.TimesheetId WHERE t.TimesheetId = @record", { record },
    );
    if (!facts?.hours || facts.unconfirmed || facts.invalid) fail(409, "This timesheet needs valid confirmed working hours before approval.");
  }
  await run("UPDATE dbo.Timesheets SET Status = @status WHERE TimesheetId = @record AND UserId = @employee",
    { record, employee, status });
  await audit(run, actor, "Timesheet" + status, "Timesheet", record, optionalText(comment));
}

module.exports = { submitTimesheet, decideTimesheet };
