const express = require("express");
const { query, withTransaction } = require("../db");
const { authenticate, requireRole } = require("../middleware/auth");
const { fail, id, date, todayKey, weekKey, sheetHours, optionalText } = require("../workflow/rules");
const { actorRole, employeeWorkspace, managerWorkspace } = require("../workflow/read");
const { submitLeave, decideLeave, submitTimesheet, decideTimesheet } = require("../workflow/write");

const employee = express.Router();
const manager = express.Router();

function handle(action) {
  return async (req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      const result = await action(req, req.user.id, todayKey());
      res.status(req.method === "POST" ? 201 : 200).json(result);
    } catch (error) {
      if (error.status) return res.status(error.status).json({ error: error.message });
      const number = error.number ?? error.originalError?.info?.number;
      if ([1205, 1222, 2601, 2627].includes(number)) {
        return res.status(409).json({ error: "Another request changed these records. Refresh and try again." });
      }
      console.error("Workflow request failed:", number || error.code || "unknown");
      res.status(500).json({ error: "Could not complete the workflow request." });
    }
  };
}

// The token supplies the actor and initial role. Workflow queries also check the active account in SQL Server.
employee.use(authenticate, requireRole("Employee"));
manager.use(authenticate, requireRole("Manager"));

employee.get("/workspace", handle(async (req, actor, today) => {
  await actorRole(query, actor, "Employee");
  return employeeWorkspace(query, actor, today, weekKey(req.query.week, today));
}));

employee.post("/leave", handle(async (req, actor, today) => {
  const { policyId, start, end, duration, reason } = req.body || {};
  const input = { policy: id(policyId), start: date(start), end: date(end), duration, reason: optionalText(reason) };
  return { id: await withTransaction(run => submitLeave(run, actor, input, today)) };
}));

employee.patch("/leave/:id/cancel", handle(async (req, actor) => {
  const record = id(req.params.id);
  await withTransaction(run => decideLeave(run, actor, record, "Cancelled", ""));
  return { status: "Cancelled" };
}));

employee.post("/timesheets", handle(async (req, actor, today) => {
  const { week: input, hours: values } = req.body || {};
  const week = weekKey(date(input), today);
  const hours = sheetHours(values, week, today);
  return { id: await withTransaction(run => submitTimesheet(run, actor, week, hours)), status: "Submitted" };
}));

manager.get("/workspace", handle(async (_req, actor, today) => {
  const account = await actorRole(query, actor, "Manager");
  return managerWorkspace(query, actor, account, today);
}));

manager.patch("/:type/:id/decision", handle(async (req, actor) => {
  const decision = { leave: decideLeave, timesheets: decideTimesheet }[req.params.type];
  if (!Object.hasOwn({ leave: true, timesheets: true }, req.params.type)) fail(404, "Record not found.");
  const record = id(req.params.id);
  const { status, comment } = req.body || {};
  if (!["Approved", "Rejected"].includes(status)) fail(400, "Choose Approved or Rejected.");
  const note = optionalText(comment);
  // The decision, related balance changes and audit entry commit together.
  await withTransaction(run => decision(run, actor, record, status, note));
  return { status };
}));

module.exports = { employee, manager };
