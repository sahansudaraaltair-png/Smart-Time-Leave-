process.env.JWT_SECRET = "payroll-test-secret";

const jwt = require("jsonwebtoken");
const request = require("supertest");
const { buildPayrollRecords, payPeriod, payrollCsv } = require("../src/payroll/records");

jest.mock("../src/db", () => ({ query: jest.fn(), withTransaction: jest.fn() }));
const { query } = require("../src/db");
const app = require("../src/app");

const period = payPeriod("2026-11");
const sheet = {
  id: 1, employeeId: 1, employee: "Example, One", status: "Approved", hasUnconfirmed: 0,
  weekStart: "2026-10-26", weekEnd: "2026-11-01", hours: 4.5,
};
const leave = {
  id: 1, employeeId: 1, employee: "Example, One", status: "Approved", policy: "Annual",
  start: "2026-11-02", end: "2026-11-02", hours: 8,
};

function token(role, expiresIn = "1h") {
  return jwt.sign({ sub: 6, name: "Payroll test", role }, "payroll-test-secret", { expiresIn });
}
function get(path, role = "Payroll") {
  return request(app).get(path).set("Authorization", "Bearer " + token(role));
}

beforeEach(() => jest.resetAllMocks());

test("months are inclusive at the boundary, including leap years", () => {
  expect(payPeriod("2028-02")).toMatchObject({ from: "2028-02-01", to: "2028-02-29", endExclusive: "2028-03-01" });
  expect(payPeriod("2026-12")).toMatchObject({ to: "2026-12-31", endExclusive: "2027-01-01" });
});

test.each(["2026-13", "2026-1", "9999-12", ["2026-11"], "", undefined])("rejects malformed period %p", (value) => {
  expect(payPeriod(value)).toBeNull();
});

test("scopes approved work dates to the month and exports leave separately", () => {
  const result = buildPayrollRecords(period, [sheet], [leave]);
  expect(result.approvedTimesheets[0]).toMatchObject({ from: "2026-11-01", to: "2026-11-01", hours: 4.5 });
  expect(result.exportRows.map(({ kind, workingHours, leaveHours }) => [kind, workingHours, leaveHours])).toEqual([
    ["Working hours", 4.5, ""], ["Leave", "", 8],
  ]);
  expect(result.summary).toMatchObject({ approvedRecords: 2, workingHours: 4.5, leaveHours: 8, readyEmployees: 1 });
});

test("unapproved, unconfirmed and invalid sheets are excluded even if supplied with hours", () => {
  const result = buildPayrollRecords(period, [
    { ...sheet, id: 2, status: "Submitted" },
    { ...sheet, id: 3, hasUnconfirmed: 1 },
    { ...sheet, id: 4, hasInvalidWorkDate: 1 },
  ], [leave]);
  expect(result.approvedTimesheets).toEqual([]);
  expect(result.warnings).toHaveLength(3);
  expect(result.summary).toMatchObject({ unconfirmed: 1, readyEmployees: 0, reviewedEmployees: 1, workingHours: 0 });
  expect(payrollCsv(result)).not.toContain("T-");
});

test("unapproved leave is ignored and cross-month leave is held for allocation", () => {
  const result = buildPayrollRecords(period, [], [
    { ...leave, id: 2, status: "Pending" },
    { ...leave, id: 3, start: "2026-10-31" },
    { ...leave, id: 4, start: "2026-12-01", end: "2026-12-02" },
  ]);
  expect(result.exportRows).toEqual([]);
  expect(result.warnings).toMatchObject([{ id: "L-3", reason: "Cross-period leave needs a daily allocation" }]);
});

test("CSV quotes names and neutralises formula-like text", () => {
  const text = payrollCsv(buildPayrollRecords(period, [{ ...sheet, employee: '=A1,"Name"' }], []));
  expect(text).toContain('"\'=A1,""Name"""');
  expect(text).toContain('"2026-11","1"');
  expect(text).toContain('"4.5","",""');
});

test.each(["records", "export"])("GET /%s rejects anonymous and non-Payroll requests", async (route) => {
  const path = "/api/payroll/" + route + "?period=2026-11";
  expect((await request(app).get(path)).status).toBe(401);
  expect((await request(app).get(path).set("Authorization", "Bearer " + token("Payroll", "-1s"))).status).toBe(401);
  for (const role of ["Employee", "Manager", "ProjectManager", "HR", "Leadership"]) {
    expect((await get(path, role)).status).toBe(403);
  }
  expect(query).not.toHaveBeenCalled();
});

test("a stale Payroll token cannot read after role removal", async () => {
  query.mockResolvedValueOnce([]);
  expect((await get("/api/payroll/export?period=2026-11")).status).toBe(403);
  expect(query).toHaveBeenCalledTimes(1);
});

test("Payroll has no write routes and cannot use HR administration", async () => {
  expect((await request(app).post("/api/payroll/records").set("Authorization", "Bearer " + token("Payroll"))).status).toBe(404);
  expect((await request(app).put("/api/hr/balances/3").set("Authorization", "Bearer " + token("Payroll")).send({ entitled: 10 })).status).toBe(403);
  expect(query).not.toHaveBeenCalled();
});

test("the API returns a filtered preview and queries only the payroll view for work", async () => {
  query.mockResolvedValueOnce([{ UserId: 6 }]).mockResolvedValueOnce([sheet]).mockResolvedValueOnce([leave]);
  const res = await get("/api/payroll/records?period=2026-11");
  expect(res.status).toBe(200);
  expect(res.headers["cache-control"]).toBe("no-store");
  expect(res.body.exportRows).toHaveLength(2);
  expect(query.mock.calls[1][0]).toContain("dbo.ReportingWorkDays");
  expect(query.mock.calls[1][1]).toEqual({ start: "2026-11-01", endExclusive: "2026-12-01" });
  expect(query.mock.calls.flat().join(" ")).not.toMatch(/TimesheetEntries|q\.Reason|PasswordHash/);
});

test("the CSV endpoint recalculates and returns an authorized attachment", async () => {
  query.mockResolvedValueOnce([{ UserId: 6 }]).mockResolvedValueOnce([sheet, { ...sheet, id: 20, hasUnconfirmed: 1 }]).mockResolvedValueOnce([leave]);
  const res = await get("/api/payroll/export?period=2026-11");
  expect(res.status).toBe(200);
  expect(res.headers["content-disposition"]).toContain("surge-payroll-2026-11.csv");
  expect(res.text).toContain('"T-1"');
  expect(res.text).toContain('"L-1"');
  expect(res.text).not.toContain('"T-20"');
});

test("an empty period has no export", async () => {
  query.mockResolvedValueOnce([{ UserId: 6 }]).mockResolvedValueOnce([]).mockResolvedValueOnce([]);
  expect((await get("/api/payroll/export?period=2026-11")).status).toBe(409);
});

test("exports eligible work and leave while holding only flagged work hours", () => {
  const result = buildPayrollRecords(period, [
    { ...sheet, hours: 9.5, holidayWorkHours: 2.5, heldWorkHours: 3 },
  ], [
    { ...leave, hours: 4 },
    { ...leave, id: 2, hours: 0, issue: "Holiday" },
  ]);
  expect(result.summary).toMatchObject({ workingHours: 9.5, leaveHours: 4, holidayWorkHours: 2.5, heldWorkHours: 3 });
  expect(result.exportRows).toHaveLength(2);
  expect(result.warnings.map(row => row.reason)).toEqual([
    "3h of work on approved leave dates held for review",
    "Approved leave falls on a public holiday",
  ]);
});
