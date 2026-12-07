const express = require("express");
const cors = require("cors");
const { authenticate, requireRole } = require("./middleware/auth");

const app = express();
const clientOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";
app.use(cors({ origin: clientOrigin }));
app.use(express.json());

// Open the frontend when someone visits the backend address in a browser.
app.get("/", (_req, res) => res.redirect(clientOrigin));

// Health check: hosting platforms and CI ping this to see the API is alive.
app.get("/api/health", (req, res) => res.json({ status: "ok", time: new Date().toISOString() }));

app.use("/api/auth", require("./routes/auth"));

// Retain the existing role-protected status endpoint.
app.get("/api/hr/ping", authenticate, requireRole("HR"), (req, res) => res.json({ message: "Hello HR" }));

app.use("/api/hr", require("./routes/hr"));
app.use("/api/payroll", require("./routes/payroll"));
app.use("/api/leadership", require("./routes/leadership"));

const workflow = require("./routes/workflow");
app.use("/api/employee", workflow.employee);
app.use("/api/manager", workflow.manager);

app.use((req, res) => res.status(404).json({ error: "Not found" }));

module.exports = app;
