process.env.JWT_SECRET = "test-secret";

const request = require("supertest");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// Replace the real database with a fake so tests run anywhere (no SQL Server needed).
jest.mock("../src/db", () => ({ query: jest.fn() }));
const { query } = require("../src/db");
const app = require("../src/app");

const tokenFor = (role) => jwt.sign({ sub: 1, role, name: "T" }, "test-secret");
const fakeUser = (pw) => [{ UserId: 7, FullName: "Eve", Email: "e@x.com", PasswordHash: bcrypt.hashSync(pw, 4), RoleName: "Employee" }];

test("GET / redirects to the Surge frontend", async () => {
  const clientOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";
  await request(app).get("/").expect(302).expect("Location", clientOrigin);
});

describe("health", () => {
  test("GET /api/health returns ok", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
  });
});

describe("login", () => {
  test("returns a token for correct credentials", async () => {
    query.mockResolvedValue(fakeUser("pw12345"));
    const res = await request(app).post("/api/auth/login").send({ email: "e@x.com", password: "pw12345" });
    expect(res.status).toBe(200);
    expect(jwt.verify(res.body.token, "test-secret").role).toBe("Employee");
  });
  test("rejects a wrong password with 401", async () => {
    query.mockResolvedValue(fakeUser("right"));
    const res = await request(app).post("/api/auth/login").send({ email: "e@x.com", password: "wrong" });
    expect(res.status).toBe(401);
  });
  test("rejects an unknown user with 401", async () => {
    query.mockResolvedValue([]);
    const res = await request(app).post("/api/auth/login").send({ email: "no@x.com", password: "x" });
    expect(res.status).toBe(401);
  });
  test.each([
    { email: 123, password: "pw12345" },
    { email: "e@x.com", password: 123 },
    { email: "   ", password: "pw12345" },
  ])("rejects invalid login fields before querying the database", async (credentials) => {
    query.mockClear();
    const res = await request(app).post("/api/auth/login").send(credentials);
    expect(res.status).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });

  test("rejects missing fields with 400", async () => {
    const res = await request(app).post("/api/auth/login").send({});
    expect(res.status).toBe(400);
  });
});

describe("role protection", () => {
  test("no token -> 401", async () => {
    expect((await request(app).get("/api/hr/ping")).status).toBe(401);
  });
  test("wrong role -> 403", async () => {
    const res = await request(app).get("/api/hr/ping").set("Authorization", `Bearer ${tokenFor("Employee")}`);
    expect(res.status).toBe(403);
  });
  test("right role -> 200", async () => {
    const res = await request(app).get("/api/hr/ping").set("Authorization", `Bearer ${tokenFor("HR")}`);
    expect(res.status).toBe(200);
  });
});
