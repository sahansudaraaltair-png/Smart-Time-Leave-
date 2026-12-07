// Run against the isolated, freshly seeded SmartTimeLeaveWorkflowCheck database only.
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const root = process.env.SURGE_SERVER_DIR || path.resolve(__dirname, "..");
require(path.join(root, "node_modules/dotenv")).config({ path: path.join(root, ".env") });
process.env.DB_NAME = "SmartTimeLeaveWorkflowCheck";
assert.ok(["localhost", "127.0.0.1", "::1"].includes(process.env.DB_SERVER), "The test requires a local SQL Server.");
const request = require(path.join(root, "node_modules/supertest"))(require(path.join(root, "src/app")));
const { query, getPool } = require(path.join(root, "src/db"));
const { add, weekOf, weekday, todayKey } = require(path.join(root, "src/workflow/rules"));

async function send(method, route, token, json, expected) {
  let call = request[method](route);
  if (token) call = call.set("Authorization", "Bearer " + token);
  if (json) call = call.send(json);
  const response = await call;
  assert.equal(response.status, expected, method + " " + route + ": " + JSON.stringify(response.body));
  return response.body;
}

async function login(email) {
  assert.ok(process.env.SURGE_TEST_PASSWORD, "Set SURGE_TEST_PASSWORD to the documented seed demo password.");
  return send("post", "/api/auth/login", null,
    { email: email + "@smarttime.test", password: process.env.SURGE_TEST_PASSWORD }, 200);
}

async function run() {
  assert.equal((await query("SELECT DB_NAME() AS name"))[0].name, "SmartTimeLeaveWorkflowCheck");
  const [{ token: employee, user }, { token: manager }, { token: other }, { token: payroll }] =
    await Promise.all(["emp4", "manager.alpha", "manager.beta", "payroll"].map(login));
  const employeeRoute = "/api/employee/workspace", managerRoute = "/api/manager/workspace";
  const initial = await send("get", employeeRoute, employee, null, 200);
  assert.equal(initial.today, todayKey());
  const balance = initial.balances.find(item => item.name === "Casual" && item.year === Number(initial.today.slice(0, 4)));
  assert.ok(balance, "Seed a Casual balance for the test employee and current year.");
  const teamBefore = await send("get", managerRoute, manager, null, 200);
  assert.ok(teamBefore.members.some(item => item.id === String(user.id)));
  assert.ok(!(await send("get", managerRoute, other, null, 200)).members.some(item => item.id === String(user.id)));
  await send("get", managerRoute, employee, null, 403);
  await send("get", employeeRoute, manager, null, 403);

  const week = add(weekOf(initial.today), -7);
  const { id: sheetId } = await send("post", "/api/employee/timesheets", employee,
    { week, hours: [8, 7.5, 8, 4, 3.5, 0, 0] }, 201);
  let team = await send("get", managerRoute, manager, null, 200);
  const submitted = team.requests.find(item => item.id === "timesheet-" + sheetId);
  assert.equal(submitted.hours, 31);
  assert.equal(submitted.status, "Submitted");
  assert.equal("entries" in submitted, false);
  assert.equal("protectedHours" in submitted, false);
  const sheetDecision = "/api/manager/timesheets/" + sheetId + "/decision";
  await send("patch", sheetDecision, other, { status: "Approved" }, 404);
  await send("patch", sheetDecision, manager, { status: "Rejected", comment: "Verify the weekly total." }, 200);
  const rejected = await send("get", employeeRoute + "?week=" + week, employee, null, 200);
  assert.equal(rejected.sheet.comment, "Verify the weekly total.");
  assert.equal(rejected.sheet.status, "Rejected");
  const resubmitted = await send("post", "/api/employee/timesheets", employee,
    { week, hours: [8, 7.5, 8, 4, 3.5, 0, 0] }, 201);
  assert.equal(resubmitted.id, sheetId);
  await send("patch", sheetDecision, manager, { status: "Approved" }, 200);
  const approved = await send("get", employeeRoute + "?week=" + week, employee, null, 200);
  assert.equal(approved.sheet.status, "Approved");
  const payRecords = await send("get", "/api/payroll/records?period=" + week.slice(0, 7), payroll, null, 200);
  assert.ok(payRecords.approvedTimesheets.some(item => item.id === "T-" + sheetId));

  const leaveDate = teamBefore.nextWeekStart;
  assert.ok(weekday(leaveDate) === 1 && leaveDate.slice(0, 4) === initial.today.slice(0, 4));
  const leaveInput = { policyId: balance.id, start: leaveDate, end: leaveDate, duration: "half", reason: "Private test text" };
  const { id: leaveId } = await send("post", "/api/employee/leave", employee, leaveInput, 201);
  await send("post", "/api/employee/leave", employee, leaveInput, 409);
  const pending = await send("get", employeeRoute, employee, null, 200);
  const findBalance = state => state.balances.find(item => item.id === balance.id && item.year === balance.year);
  assert.equal(findBalance(pending).pending, balance.pending + 0.5);
  const pendingLeave = pending.requests.find(item => item.recordId === leaveId);
  assert.equal(pendingLeave.status, "Pending");
  const teamPending = await send("get", managerRoute, manager, null, 200);
  const pendingForManager = teamPending.requests.find(item => item.id === "leave-" + leaveId);
  assert.equal(pendingForManager.status, "Pending");
  assert.equal(JSON.stringify(pendingForManager).includes(leaveInput.reason), false);

  // Insert one isolated pre-existing work record to exercise conflict detection on a leave date.
  const [{ id: overlapSheet }] = await query(
    "INSERT dbo.Timesheets (UserId, WeekStart, Status) OUTPUT inserted.TimesheetId AS id VALUES (@userId, CONVERT(date,@leaveDate,23), N'Approved')",
    { userId: user.id, leaveDate },
  );
  await query(
    "INSERT dbo.WorkflowManualTime (TimesheetId, WorkDate, Hours, Source, IsConfirmed) VALUES (@overlapSheet,CONVERT(date,@leaveDate,23),2,N'Manual',1)",
    { overlapSheet, leaveDate },
  );
  const leaveDecision = "/api/manager/leave/" + leaveId + "/decision";
  await send("patch", leaveDecision, other, { status: "Approved" }, 404);
  const [first, second] = await Promise.all([1, 2].map(() => request.patch(leaveDecision)
    .set("Authorization", "Bearer " + manager).send({ status: "Approved", comment: "Approved test leave" })));
  assert.deepEqual([first.status, second.status].sort(), [200, 409]);
  const after = await send("get", employeeRoute, employee, null, 200);
  assert.equal(findBalance(after).pending, balance.pending);
  assert.equal(findBalance(after).used, balance.used + 0.5);
  const leave = after.requests.find(item => item.recordId === leaveId);
  assert.equal(leave.status, "Approved");
  assert.deepEqual(leave.dates, [{ date: leaveDate, hours: 4, conflictHours: 2 }]);

  team = await send("get", managerRoute, manager, null, 200);
  const { teamDay } = await import(pathToFileURL(path.join(root, "../client/src/pages/manager/managerDemo.js")).href);
  assert.equal(teamDay(team, team.requests, leaveDate).availableHours,
    teamDay(teamPending, teamPending.requests, leaveDate).availableHours - 4);
  assert.equal(teamDay(team, team.requests, leaveDate).away.find(item => item.id === String(user.id)).availableHours, 4);

  const laterDate = add(leaveDate, 1);
  const { id: cancelId } = await send("post", "/api/employee/leave", employee,
    { ...leaveInput, start: laterDate, end: laterDate }, 201);
  await send("patch", "/api/employee/leave/" + cancelId + "/cancel", employee, null, 200);
  const cancelled = await send("get", employeeRoute, employee, null, 200);
  assert.equal(findBalance(cancelled).pending, balance.pending);
  const { id: rejectId } = await send("post", "/api/employee/leave", employee,
    { ...leaveInput, start: laterDate, end: laterDate }, 201);
  await send("patch", "/api/manager/leave/" + rejectId + "/decision", manager, { status: "Rejected" }, 200);
  const final = await send("get", employeeRoute, employee, null, 200);
  assert.equal(findBalance(final).pending, balance.pending);
  assert.equal(findBalance(final).used, balance.used + 0.5);
  const [audit] = await query(
    "SELECT COUNT(*) AS total FROM dbo.AuditLog WHERE EntityType = N'LeaveRequest' AND Action = N'LeaveApproved' AND EntityId = @leaveId",
    { leaveId },
  );
  assert.equal(audit.total, 1);
  console.log("SQL workflow passed: submission, rejection and resubmission, cross-team denial, approved payroll time, half-day calendar and capacity, balance, overlap, cancellation, and concurrent approval.");
}

run().catch(error => { console.error(error); process.exitCode = 1; })
  .finally(async () => { await (await getPool()).close(); });
