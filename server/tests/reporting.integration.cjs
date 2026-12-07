const assert = require("node:assert/strict");
const path = require("node:path");
const supertest = require("supertest");

require("dotenv").config({ path: path.join(__dirname, "../.env") });
process.env.DB_NAME = "SmartTimeLeaveReportingCheck";
assert.ok(["localhost", "127.0.0.1", "::1"].includes(process.env.DB_SERVER), "This verification requires local SQL Server.");
assert.ok(process.env.SURGE_TEST_PASSWORD, "Set the documented seed password in SURGE_TEST_PASSWORD.");
const api = supertest(require("../src/app"));
const { query, getPool } = require("../src/db");

async function get(url, token) {
  const result = await api.get(url).set("Authorization", "Bearer " + token);
  assert.equal(result.status, 200, url + " " + JSON.stringify(result.body));
  return result;
}

async function login(user) {
  const result = await api.post("/api/auth/login")
    .send({ email: user + "@smarttime.test", password: process.env.SURGE_TEST_PASSWORD });
  assert.equal(result.status, 200);
  return result.body.token;
}

async function approve(manager, route) {
  const result = await api.patch(route).set("Authorization", "Bearer " + manager).send({ status: "Approved" });
  assert.equal(result.status, 200, route + " " + JSON.stringify(result.body));
}

async function run() {
  assert.equal((await query("SELECT DB_NAME() AS name"))[0].name, "SmartTimeLeaveReportingCheck");
  const [manager, payroll, leader, hr] = await Promise.all(["manager.alpha", "payroll", "leader", "hr"].map(login));
  const [employee] = await query("SELECT UserId AS id, TeamId AS team FROM dbo.Users WHERE Email = N'emp5@smarttime.test'");
  const scope = "/api/leadership/analytics?month=2026-11&department=" + employee.team;
  const hrScope = "/api/hr/reports?year=2026&team=" + employee.team;
  const path = "/api/payroll/records?period=";
  const managerView = (await get("/api/manager/workspace", manager)).body;
  const requests = managerView.requests.filter(item => item.memberId === String(employee.id));
  const cross = requests.find(item => item.type === "Leave" && item.start === "2026-10-30");
  const sheets = requests.filter(item => item.type === "Timesheet");
  assert.equal(sheets.length, 2);
  if (cross.status === "Pending") {
    const before = (await get(path + "2026-11", payroll)).body;
    assert.ok(!before.approvedLeave.some(row => row.id === "L-" + cross.recordId));
    assert.ok(!before.approvedTimesheets.some(row => row.employeeId === employee.id));
    assert.equal((await get(scope, leader)).body.summary.confirmedHours, 0);
    await approve(manager, "/api/manager/leave/" + cross.recordId + "/decision");
  }
  for (const sheet of sheets) {
    if (sheet.status === "Submitted") await approve(manager, "/api/manager/timesheets/" + sheet.recordId + "/decision");
  }

  const october = (await get(path + "2026-10", payroll)).body;
  const november = (await get(path + "2026-11", payroll)).body;
  const crossRow = data => data.approvedLeave.find(row => row.id === "L-" + cross.recordId);
  assert.deepEqual([crossRow(october).from, crossRow(october).to, crossRow(october).hours], ["2026-10-30", "2026-10-30", 8]);
  assert.deepEqual([crossRow(november).from, crossRow(november).to, crossRow(november).hours], ["2026-11-02", "2026-11-02", 8]);
  assert.ok(november.approvedLeave.some(row => row.from === "2026-11-04" && row.hours === 4));
  assert.ok(!november.approvedLeave.some(row => row.from === "2026-11-05" || row.from === "2026-11-09"));
  assert.ok(november.warnings.some(row => row.reason.includes("public holiday")));
  assert.ok(november.warnings.some(row => row.reason.includes("another request")));
  assert.ok(november.warnings.some(row => row.reason.includes("daily allocation")));
  assert.deepEqual([october.summary.workingHours, october.summary.heldWorkHours], [5, 6]);
  assert.deepEqual([november.summary.workingHours, november.summary.heldWorkHours, november.summary.holidayWorkHours, november.summary.leaveHours], [9.5, 5, 2.5, 20]);
  const csv = (await get("/api/payroll/export?period=2026-11", payroll)).text;
  assert.match(csv, /"2026-11-02","2026-11-02","","8","Casual"/);
  assert.match(csv, /"2026-11-04","2026-11-04","","4","Sick"/);
  assert.match(csv, /"9.5","",""/);
  assert.ok(!/Private work note|Private reporting fixture/.test(csv));

  const priorYear = (await get(path + "2025-12", payroll)).body;
  const currentYear = (await get(path + "2026-01", payroll)).body;
  assert.deepEqual([priorYear.summary.leaveHours, currentYear.summary.leaveHours], [8, 8]);

  const people = (await get(hrScope, hr)).body;
  assert.deepEqual(people.distribution.map(row => [row.policy, row.hours]), [["Casual", 16], ["Sick", 12]]);
  const employeeWork = people.workingTime.find(row => row.employeeId === employee.id);
  assert.deepEqual([employeeWork.hours, employeeWork.heldWorkHours, employeeWork.holidayWorkHours], [14.5, 11, 2.5]);
  assert.equal(people.leaveIssues, 1);
  assert.ok(!/Private work note|Private reporting fixture/.test(JSON.stringify(people)));
  assert.ok((await get("/api/hr/reports?year=2026", hr)).body.distribution.some(row => row.policy === "Sick" && row.hours === 20));

  const analytics = (await get(scope, leader)).body;
  assert.equal(analytics.summary.planned, 800);
  assert.equal(analytics.summary.approvedLeave, 20);
  assert.equal(analytics.summary.available, 780);
  assert.deepEqual([analytics.summary.confirmedHours, analytics.summary.heldWorkHours, analytics.summary.holidayWorkHours], [9.5, 5, 2.5]);
  assert.equal(analytics.summary.utilisation, 9.5 / 780);
  assert.equal((await get("/api/leadership/analytics?month=2026-11", leader)).body.summary.utilisation, null);
  assert.ok(!/employeeId|TimesheetId|Reason|Private work note|Private reporting fixture/i.test(JSON.stringify(analytics)));
  for (const [url, token] of [[hrScope, leader], [scope, hr], [path + "2026-11", manager]]) {
    assert.equal((await api.get(url).set("Authorization", "Bearer " + token)).status, 403);
  }

  console.log("SQL reporting passed: Manager approvals, half day, added holiday, same-date work held, leave overlap, monthly and yearly boundaries, HR and executive totals, CSV, and role isolation.");
}

run().catch(error => { console.error(error); process.exitCode = 1; })
  .finally(async () => { await (await getPool()).close(); });
