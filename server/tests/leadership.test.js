process.env.JWT_SECRET = "leadership-test-secret";

const jwt = require("jsonwebtoken");
const request = require("supertest");
const { buildAnalytics, reportWindow, workdays } = require("../src/leadership/metrics");

jest.mock("../src/db", () => ({ query: jest.fn(), withTransaction: jest.fn() }));
const { query } = require("../src/db");
const app = require("../src/app");

const window = reportWindow("2026-11", new Date("2026-12-05T12:00:00Z"));
const departments = [{ id: 1, name: "Team Alpha", headcount: 3 }, { id: 2, name: "Team Beta", headcount: 2 }];
const confirmed = [{ department: 1, month: "2026-11", hours: 230 }, { department: 2, month: "2026-11", hours: 64 }];
const holiday = [{ date: "2026-11-11", name: "Day off" }];
const leave = [
  { department: 1, from: "2026-11-02", to: "2026-11-02", hours: 8, issue: null, count: 1 },
  { department: 1, from: "2026-11-03", to: "2026-11-03", hours: 8, issue: null, count: 1 },
  { department: 1, from: "2026-11-04", to: "2026-11-04", hours: 4, issue: null, count: 1 },
];

beforeEach(() => jest.resetAllMocks());

function roleToken(role, expiresIn = "1h") {
  return jwt.sign({ sub: 1, role, name: "Test" }, "leadership-test-secret", { expiresIn });
}

function get(path, role = "Leadership") {
  return request(app).get("/api/leadership/analytics" + path).set("Authorization", "Bearer " + roleToken(role));
}

test("selects the last completed month and caps a current month at today", () => {
  expect(reportWindow(undefined, new Date("2026-12-05T10:00:00Z"))).toMatchObject(window);
  expect(reportWindow("2026-12", new Date("2026-12-05T10:00:00Z")).to).toBe("2026-12-05");
  expect(reportWindow("2027-01", new Date("2026-12-05T10:00:00Z"))).toBeNull();
  expect(window.months).toHaveLength(6);
  expect(window.upcoming).toHaveLength(10);
  expect(window.upcoming[0]).toBe("2026-12-07");
});

test("counts weekdays without deducting a weekend holiday twice", () => {
  expect(workdays("2026-11-01", "2026-11-30", new Set(["2026-11-11", "2026-11-08"]))).toBe(20);
  expect(workdays("2026-12-06", "2026-12-05", new Set())).toBe(0);
});

test("aggregates hours before calculating organisation utilisation and keeps partial leave", () => {
  const data = buildAnalytics(window, departments, confirmed, leave, holiday, null);
  expect(data.summary).toMatchObject({ headcount: 5, confirmedHours: 294, planned: 800, approvedLeave: 20, available: 780 });
  expect(data.summary.utilisation).toBeCloseTo(294 / 780);
  expect(data.summary.capacity).toBeCloseTo(780 / 800);
  expect(data.rows[0]).toMatchObject({ planned: 480, available: 460, utilisation: 0.5 });
  expect(data.trend.at(-1).utilisation).toBeCloseTo(294 / 780);
});

test("withholds affected ratios for ambiguous or overlapping leave and keeps confirmed hours", () => {
  const uncertain = [...leave, { department: 1, from: "2026-11-04", to: "2026-11-06", hours: 0, count: 1, issue: "Allocation" }];
  const overall = buildAnalytics(window, departments, confirmed, uncertain, holiday, null);
  expect(overall.summary).toMatchObject({ available: null, capacity: null, utilisation: null, confirmedHours: 294, unresolved: 1 });
  expect(overall.rows[1].available).toBe(320);
  const overlap = [{ ...leave[1], hours: 0, issue: "Overlap" }];
  expect(buildAnalytics(window, departments, confirmed, overlap, holiday, 1).summary.unresolved).toBe(1);
});

test("filters reports and upcoming capacity to the selected department without identifiers", () => {
  const later = [{ department: 1, from: "2026-12-07", to: "2026-12-07", hours: 8, count: 1, issue: null }];
  const result = buildAnalytics(window, departments, confirmed, later, [{ date: "2026-12-09", name: "Public holiday" }], 1);
  expect(result.rows.map(({ name }) => name)).toEqual(["Team Alpha"]);
  expect(result.upcoming[0]).toMatchObject({ date: "2026-12-07", planned: 24, available: 16 });
  expect(result.upcoming[2]).toMatchObject({ date: "2026-12-09", planned: 0, available: 0, capacity: null, holiday: "Public holiday" });
  expect(result.departments[0]).toEqual({ id: 1, name: "Team Alpha" });
});

test("rejects anonymous, expired and non-Leadership requests without a data query", async () => {
  expect((await request(app).get("/api/leadership/analytics")).status).toBe(401);
  expect((await request(app).get("/api/leadership/analytics").set("Authorization", "Bearer " + roleToken("Leadership", "-1s"))).status).toBe(401);
  for (const role of ["Employee", "Manager", "ProjectManager", "HR", "Payroll"]) {
    expect((await get("", role)).status).toBe(403);
  }
  expect(query).not.toHaveBeenCalled();
});

test("validates filters and requires an active Leadership account", async () => {
  expect((await get("?month=2026-13")).status).toBe(400);
  expect((await get("?department=invalid")).status).toBe(400);
  query.mockResolvedValueOnce([]);
  expect((await get("")).status).toBe(403);
  expect(query).toHaveBeenCalledTimes(1);
});

test("returns only department/organisation data and queries the restricted work view", async () => {
  query.mockResolvedValueOnce([{ UserId: 1 }]).mockResolvedValueOnce(departments)
    .mockResolvedValueOnce(confirmed).mockResolvedValueOnce(leave).mockResolvedValueOnce(holiday);
  const response = await get("?month=2026-11&department=1");
  expect(response.status).toBe(200);
  expect(response.headers["cache-control"]).toBe("no-store");
  expect(response.body.rows.map(({ id }) => id)).toEqual([1]);
  expect(JSON.stringify(response.body)).not.toMatch(/UserId|Reason|EmployeeId|TimesheetId|Activity/i);
  expect(query.mock.calls[2][0]).toContain("dbo.ReportingWorkDays");
  expect(query.mock.calls[2][1].department).toBe(1);
  expect(query.mock.calls.map(([text]) => text).join(" ")).not.toMatch(/q\.Reason|TimesheetEntries|PasswordHash/);
});

test("Leadership cannot mutate administrative or analytics data", async () => {
  const header = "Bearer " + roleToken("Leadership");
  expect((await request(app).post("/api/leadership/analytics").set("Authorization", header)).status).toBe(404);
  expect((await request(app).put("/api/hr/policies/1").set("Authorization", header)).status).toBe(403);
  expect(query).not.toHaveBeenCalled();
});

test("reports held and holiday work separately within department totals", () => {
  const work = [{ ...confirmed[0], hours: 12, heldWorkHours: 3, holidayWorkHours: 4 }];
  const data = buildAnalytics(window, departments, work, leave, holiday, 1);
  expect(data.summary).toMatchObject({ confirmedHours: 12, heldWorkHours: 3, holidayWorkHours: 4, approvedLeave: 20 });
  expect(data.summary.utilisation).toBeCloseTo(12 / 460);
});
