process.env.JWT_SECRET = "hr-test-secret";

const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/db", () => ({ query: jest.fn(), withTransaction: jest.fn() }));
const { query, withTransaction } = require("../src/db");
const app = require("../src/app");

function asRole(call, role, expiresIn = "1h") {
  const token = jwt.sign({ sub: 4, name: "Test HR", role }, "hr-test-secret", { expiresIn });
  return call.set("Authorization", "Bearer " + token);
}

const policy = { name: " Annual plus ", annualDays: 12.5, noticeDays: 2, maxConsecutive: null };
const holiday = { name: "Local test", date: "2028-02-29" };
const balance = { employeeId: 10, policyId: 2, year: 2026, entitled: 20, reason: "Approved correction" };

beforeEach(() => {
  jest.resetAllMocks();
  withTransaction.mockImplementation((work) => work(query));
});

test.each([
  ["get", "/overview"], ["get", "/employees"], ["get", "/employees/10"],
  ["get", "/policies"], ["post", "/policies"], ["put", "/policies/2"],
  ["get", "/holidays"], ["post", "/holidays"], ["put", "/holidays/2"],
  ["get", "/balances"], ["post", "/balances"], ["put", "/balances/2"],
  ["get", "/audit"], ["get", "/reports"],
])("%s %s rejects missing authentication and wrong roles", async (method, path) => {
  const endpoint = "/api/hr" + path;
  expect((await request(app)[method](endpoint)).status).toBe(401);
  for (const role of ["Employee", "Manager", "ProjectManager", "Payroll", "Leadership"]) {
    expect((await asRole(request(app)[method](endpoint), role)).status).toBe(403);
  }
  expect(query).not.toHaveBeenCalled();
  expect(withTransaction).not.toHaveBeenCalled();
});

test("expired HR token is rejected", async () => {
  expect((await asRole(request(app).get("/api/hr/audit"), "HR", "-1s")).status).toBe(401);
});

test("employee search uses parameters and HR does not query raw or password fields", async () => {
  query.mockResolvedValue([{ id: 10, name: "Example Employee" }]);
  const response = await asRole(request(app).get("/api/hr/employees").query({ search: "Example" }), "HR");
  expect(response.status).toBe(200);
  expect(response.headers["cache-control"]).toBe("no-store");
  expect(query).toHaveBeenCalledWith(expect.stringContaining("CHARINDEX(@search"), { search: "Example" });
  expect(query.mock.calls[0][0]).not.toMatch(/PasswordHash|TimesheetEntries|Git|Jira|Calendar/i);
  expect(response.body.employees).toHaveLength(1);
});

test("employee record returns only safe leave history columns", async () => {
  query.mockResolvedValueOnce([{ id: 10, name: "Example" }]).mockResolvedValueOnce([]).mockResolvedValueOnce([{ status: "Approved" }]);
  const response = await asRole(request(app).get("/api/hr/employees/10"), "HR");
  expect(response.status).toBe(200);
  expect(response.body.history).toEqual([{ status: "Approved" }]);
  expect(query.mock.calls.map(([sql]) => sql).join(" ")).not.toMatch(/q\.Reason|PasswordHash|TimesheetEntries/i);
});

test.each([
  ["post", "/policies", policy, 201, "LeavePolicyCreated", "LeaveType"],
  ["put", "/policies/2", policy, 200, "LeavePolicyUpdated", "LeaveType"],
  ["post", "/holidays", holiday, 201, "HolidayCreated", "Holiday"],
  ["put", "/holidays/2", holiday, 200, "HolidayUpdated", "Holiday"],
  ["post", "/balances", balance, 201, "LeaveBalanceAssigned", "LeaveBalance"],
  ["put", "/balances/2", balance, 200, "LeaveBalanceAdjusted", "LeaveBalance"],
])("%s %s writes an audit entry with the authenticated actor", async (method, path, payload, status, action, entityType) => {
  query.mockResolvedValueOnce([{ UserId: 4 }]).mockResolvedValueOnce([{ id: 2, entitled: 20, previousEntitled: 18 }]);
  const response = await asRole(request(app)[method]("/api/hr" + path).send(payload), "HR");
  expect(response.status).toBe(status);
  expect(response.body.record.id).toBe(2);
  expect(withTransaction).toHaveBeenCalledTimes(1);
  expect(query.mock.calls[0][0]).toContain("u.IsActive = 1");
  expect(query).toHaveBeenLastCalledWith(expect.stringContaining("INSERT dbo.AuditLog"), expect.objectContaining({
    actor: 4, action, entityType, entityId: 2,
  }));
});

test.each([
  ["/policies", { ...policy, annualDays: 3.25 }],
  ["/holidays", { ...holiday, date: "2026-02-29" }],
  ["/balances", { ...balance, reason: " " }],
])("rejects invalid payload for %s without touching SQL", async (path, body) => {
  expect((await asRole(request(app).post("/api/hr" + path).send(body), "HR")).status).toBe(400);
  expect(query).not.toHaveBeenCalled();
  expect(withTransaction).not.toHaveBeenCalled();
});

test("a stale HR token cannot write after role or account access is removed", async () => {
  query.mockResolvedValueOnce([]);
  const response = await asRole(request(app).post("/api/hr/holidays").send(holiday), "HR");
  expect(response.status).toBe(403);
  expect(query).toHaveBeenCalledTimes(1);
});

test("a missing record gives 404 and creates no audit entry", async () => {
  query.mockResolvedValueOnce([{ UserId: 4 }]).mockResolvedValueOnce([]);
  expect((await asRole(request(app).put("/api/hr/holidays/99").send(holiday), "HR")).status).toBe(404);
  expect(query).toHaveBeenCalledTimes(2);
});

test("balance cannot be lowered below used and pending days", async () => {
  query.mockResolvedValueOnce([{ UserId: 4 }]).mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: 2 }]);
  expect((await asRole(request(app).put("/api/hr/balances/2").send({ ...balance, entitled: 1 }), "HR")).status).toBe(409);
  expect(query.mock.calls.map(([sql]) => sql).join(" ")).not.toContain("INSERT dbo.AuditLog");
});

test("a duplicate policy returns 409 without attempting to write an audit event", async () => {
  query.mockResolvedValueOnce([{ UserId: 4 }]).mockRejectedValueOnce({ number: 2627 });
  expect((await asRole(request(app).post("/api/hr/policies").send(policy), "HR")).status).toBe(409);
  expect(query).toHaveBeenCalledTimes(2);
});

test("if the audit write fails the route does not report success", async () => {
  const logger = jest.spyOn(console, "error").mockImplementation(() => {});
  try {
    query.mockResolvedValueOnce([{ UserId: 4 }]).mockResolvedValueOnce([{ id: 2 }]).mockRejectedValueOnce(new Error("audit offline"));
    expect((await asRole(request(app).post("/api/hr/policies").send(policy), "HR")).status).toBe(500);
  } finally {
    logger.mockRestore();
  }
});

test("reports carry year, team, and policy filters without querying activity", async () => {
  query.mockResolvedValueOnce([{ UserId: 4 }]).mockResolvedValue([]);
  const response = await asRole(request(app).get("/api/hr/reports?year=2026&team=1&policy=2"), "HR");
  expect(response.status).toBe(200);
  expect(query.mock.calls[1][1]).toMatchObject({ year: 2026, teamId: 1, policyId: 2 });
  expect(query.mock.calls[1][0]).not.toMatch(/TimesheetEntries|PasswordHash|q\.Reason/);
});

test("former HR account cannot read the approved time and leave report", async () => {
  query.mockResolvedValueOnce([]);
  expect((await asRole(request(app).get("/api/hr/reports"), "HR")).status).toBe(403);
  expect(query).toHaveBeenCalledTimes(1);
});
