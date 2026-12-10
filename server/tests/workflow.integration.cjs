// Run against the isolated, freshly seeded SmartTimeLeaveSprint1Check database only.
const assert = require("node:assert/strict");
const path = require("node:path");

const root = process.env.SURGE_SERVER_DIR || path.resolve(__dirname, "..");
require(path.join(root, "node_modules/dotenv")).config({ path: process.env.SURGE_ENV_FILE || path.join(root, ".env") });
process.env.DB_NAME = "SmartTimeLeaveSprint1Check";
assert.ok(["localhost", "127.0.0.1", "::1"].includes(process.env.DB_SERVER), "The test requires a local SQL Server.");
const request = require(path.join(root, "node_modules/supertest"))(require(path.join(root, "src/app")));
const { query, getPool } = require(path.join(root, "src/db"));
const { add, weekOf, todayKey } = require(path.join(root, "src/workflow/rules"));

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
  assert.equal((await query("SELECT DB_NAME() AS name"))[0].name, "SmartTimeLeaveSprint1Check");
  const [{ token: employee, user }, { token: manager }, { token: other }, { token: payroll }] =
    await Promise.all(["emp4", "manager.alpha", "manager.beta", "payroll"].map(login));
  const employeeRoute = "/api/employee/workspace", managerRoute = "/api/manager/workspace";
  const initial = await send("get", employeeRoute, employee, null, 200);
  assert.equal(initial.today, todayKey());
  assert.equal("requests" in initial, false);
  assert.equal("balances" in initial, false);
  const teamBefore = await send("get", managerRoute, manager, null, 200);
  assert.ok(teamBefore.members.some(item => item.id === String(user.id)));
  assert.ok(!(await send("get", managerRoute, other, null, 200)).members.some(item => item.id === String(user.id)));
  await send("get", managerRoute, employee, null, 403);
  await send("get", employeeRoute, manager, null, 403);

  assert.ok(teamBefore.requests.every(item => item.type === "Timesheet"));
  await send("post", "/api/employee/leave", employee, {}, 404);
  await send("patch", "/api/employee/leave/1/cancel", employee, {}, 404);
  await send("patch", "/api/manager/leave/1/decision", manager, {}, 404);

  const taken = new Set((await query("SELECT CONVERT(char(10), WeekStart, 23) AS week FROM dbo.Timesheets WHERE UserId = @actor", { actor: user.id })).map(({ week }) => week));
  let week = add(weekOf(initial.today), -7);
  while (taken.has(week)) week = add(week, -7);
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

  console.log("SQL Sprint 1 workflow passed: submission, rejection, resubmission, approval, cross-team denial, payroll reporting, and disabled leave routes.");
}

run().catch(error => { console.error(error); process.exitCode = 1; })
  .finally(async () => { await (await getPool()).close(); });
