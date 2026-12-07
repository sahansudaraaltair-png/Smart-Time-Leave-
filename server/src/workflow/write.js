const { fail, add, requestedDays, optionalText } = require("./rules");
const { actorRole, lockEmployee, holidays } = require("./read");

async function audit(run, actor, action, entity, record, detail = "") {
  await run("INSERT dbo.AuditLog (ActorId, Action, EntityType, EntityId, Detail) VALUES (@actor, @action, @entity, @record, @detail)",
    { actor, action, entity, record, detail });
}

async function calendarDays(run, start, end, duration) {
  const calendar = await holidays(run);
  return requestedDays(start, end, duration, new Set(calendar.map(day => day.date)));
}

async function saveDays(run, record, days) {
  for (const { date, hours } of days) {
    await run("INSERT dbo.WorkflowLeaveDays (LeaveRequestId, WorkDate, Hours) VALUES (@record, CONVERT(date,@date,23), @hours)",
      { record, date, hours });
  }
}

// Pending holds days during review. Approval moves them to Used. Rejection or cancellation releases them.
async function changeBalance(run, operation, params) {
  const changes = {
    reserve: "SET Pending = Pending + @days",
    approve: "SET Used = Used + @days, Pending = Pending - @days",
    release: "SET Pending = Pending - @days",
    legacy: "SET Used = Used + @days",
  };
  const guard = operation === "approve" || operation === "release" ?
    "Pending >= @days AND Entitled >= Used + Pending" :
    "Entitled - Used - Pending >= @days";
  const rows = await run(
    "UPDATE dbo.LeaveBalances " + changes[operation] +
    " OUTPUT INSERTED.BalanceId WHERE UserId = @employee AND LeaveTypeId = @policy AND Year = @year AND " + guard,
    params,
  );
  if (!rows.length) fail(409, "The assigned leave balance does not cover this change.");
}

async function submitLeave(run, actor, input, today) {
  const { policy, start, end, duration, reason } = input;
  await actorRole(run, actor, "Employee", true);
  await lockEmployee(run, actor);
  const [rules] = await run(
    "SELECT p.NoticeDays AS notice, p.MaxConsecutive AS maximum FROM dbo.LeaveTypes p" +
    " JOIN dbo.LeaveBalances b ON b.LeaveTypeId = p.LeaveTypeId" +
    " WHERE b.UserId = @actor AND b.Year = @year AND p.LeaveTypeId = @policy",
    { actor, year: Number(start.slice(0, 4)), policy },
  );
  if (!rules) fail(409, "There is no assigned balance for this policy and year.");
  if (start < add(today, rules.notice)) fail(409, "This policy requires " + rules.notice + " days' notice.");
  const dates = await calendarDays(run, start, end, duration);
  if (rules.maximum !== null && dates.length > rules.maximum) {
    fail(409, "This policy allows at most " + rules.maximum + " consecutive workdays.");
  }
  const overlap = await run(
    "SELECT TOP (1) LeaveRequestId FROM dbo.LeaveRequests WHERE UserId = @actor AND Status IN (N'Pending',N'Approved')" +
    " AND StartDate <= CONVERT(date,@end,23) AND EndDate >= CONVERT(date,@start,23)",
    { actor, start, end },
  );
  if (overlap.length) fail(409, "This range overlaps an existing leave request.");
  const hours = dates.reduce((sum, day) => sum + day.hours, 0);
  await changeBalance(run, "reserve", { employee: actor, policy, year: Number(start.slice(0, 4)), days: hours / 8 });
  const [{ id: record }] = await run(
    "INSERT dbo.LeaveRequests (UserId, LeaveTypeId, StartDate, EndDate, Hours, Reason)" +
    " OUTPUT INSERTED.LeaveRequestId AS id VALUES (@actor,@policy,CONVERT(date,@start,23),CONVERT(date,@end,23),@hours,NULLIF(@reason,N''))",
    { actor, policy, start, end, hours, reason },
  );
  await saveDays(run, record, dates);
  await audit(run, actor, "LeaveSubmitted", "LeaveRequest", record);
  return record;
}

async function ownerForDecision(run, actor, record, type) {
  const table = type === "Leave" ? "LeaveRequests" : "Timesheets";
  const primaryKey = type === "Leave" ? "LeaveRequestId" : "TimesheetId";
  const [owner] = await run(
    "SELECT q.UserId AS employee FROM dbo." + table + " q JOIN dbo.Users u ON u.UserId = q.UserId" +
    " JOIN dbo.Roles r ON r.RoleId = u.RoleId WHERE q." + primaryKey + " = @record" +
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

async function decideLeave(run, actor, record, status, comment) {
  const cancelled = status === "Cancelled";
  await actorRole(run, actor, cancelled ? "Employee" : "Manager", true);
  const employee = cancelled ? actor : await ownerForDecision(run, actor, record, "Leave");
  if (cancelled) await lockEmployee(run, employee);
  const [request] = await run(
    "SELECT q.LeaveTypeId AS policy, CONVERT(char(10),q.StartDate,23) AS start," +
    " CONVERT(char(10),q.EndDate,23) AS [end], q.Hours AS hours, q.Status AS status," +
    " CASE WHEN EXISTS (SELECT 1 FROM dbo.WorkflowLeaveDays d WHERE d.LeaveRequestId = q.LeaveRequestId) THEN 1 ELSE 0 END AS reserved" +
    " FROM dbo.LeaveRequests q WITH (UPDLOCK,HOLDLOCK) WHERE q.LeaveRequestId = @record AND q.UserId = @employee",
    { record, employee },
  );
  if (!request) fail(404, "Record not found.");
  if (request.status !== "Pending") fail(409, "This leave request has already been decided.");
  const { start, end, hours, policy, reserved } = request;
  const balance = { employee, policy, year: Number(start.slice(0, 4)), days: Number(hours) / 8 };
  if (status === "Approved") {
    const dates = await calendarDays(run, start, end, Number(hours) === 4 ? "half" : "full");
    if (dates.reduce((total, day) => total + day.hours, 0) !== Number(hours)) {
      fail(409, "This request needs a valid daily leave allocation before approval.");
    }
    const overlap = await run(
      "SELECT TOP (1) LeaveRequestId FROM dbo.LeaveRequests WHERE UserId = @employee AND Status = N'Approved'" +
      " AND LeaveRequestId <> @record AND StartDate <= CONVERT(date,@end,23) AND EndDate >= CONVERT(date,@start,23)",
      { employee, record, start, end },
    );
    if (overlap.length) fail(409, "This request overlaps approved leave.");
    // Some older requests lack a reservation. Charge those directly on approval.
    await changeBalance(run, reserved ? "approve" : "legacy", balance);
    if (!reserved) await saveDays(run, record, dates);
  } else if (reserved) {
    await changeBalance(run, "release", balance);
  }
  await run(
    "UPDATE dbo.LeaveRequests SET Status = @status, DecidedBy = @actor, DecidedAt = SYSUTCDATETIME()," +
    " DecisionNote = NULLIF(@comment,N'') WHERE LeaveRequestId = @record AND UserId = @employee",
    { record, employee, actor, status, comment },
  );
  await audit(run, actor, "Leave" + status, "LeaveRequest", record, comment);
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
  const employee = await ownerForDecision(run, actor, record, "Timesheet");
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

module.exports = { submitLeave, decideLeave, submitTimesheet, decideTimesheet };
