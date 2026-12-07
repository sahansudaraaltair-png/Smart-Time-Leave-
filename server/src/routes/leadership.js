const express = require("express");
const { authenticate, requireRole } = require("../middleware/auth");
const { query } = require("../db");
const { reportWindow, buildAnalytics } = require("../leadership/metrics");

const router = express.Router();
// Teams act as departments. SQL groups the results by department before they reach the report builder.
const workforce = [
  "WITH Workforce AS (",
  " SELECT u.UserId, COALESCE(u.TeamId,0) AS DepartmentId",
  " FROM dbo.Users u JOIN dbo.Roles r ON r.RoleId = u.RoleId",
  " WHERE u.IsActive = 1 AND r.RoleName = N'Employee'",
  ") ",
].join(" ");

router.get("/analytics", authenticate, requireRole("Leadership"), async (req, res) => {
  res.set("Cache-Control", "no-store");
  const window = reportWindow(req.query.month);
  if (!window) return res.status(400).json({ error: "Choose a valid reporting month up to the current month." });
  const rawGroup = req.query.department;
  if (rawGroup !== undefined && (typeof rawGroup !== "string" || !/^\d{1,10}$/.test(rawGroup) || Number(rawGroup) > 2147483647)) {
    return res.status(400).json({ error: "Choose an available department." });
  }

  try {
    const active = await query(
      "SELECT u.UserId FROM dbo.Users u JOIN dbo.Roles r ON r.RoleId = u.RoleId WHERE u.UserId = @actor AND u.IsActive = 1 AND r.RoleName = N'Leadership'",
      { actor: req.user.id },
    );
    if (!active.length) return res.status(403).json({ error: "An active Leadership account is required." });
    const departments = await query(workforce + [
      "SELECT w.DepartmentId AS id, COALESCE(t.TeamName,N'Unassigned') AS name, COUNT(*) AS headcount",
      "FROM Workforce w LEFT JOIN dbo.Teams t ON t.TeamId = w.DepartmentId",
      "GROUP BY w.DepartmentId,t.TeamName ORDER BY name",
    ].join(" "));
    const selected = rawGroup === undefined ? null : Number(rawGroup);
    if (selected != null && !departments.some(({ id }) => id === selected)) {
      return res.status(400).json({ error: "That department is unavailable." });
    }
    const params = {
      from: window.months[0] + "-01", to: window.to, upcomingTo: window.upcoming.at(-1), department: selected,
    };
    const [work, leave, holidays] = await Promise.all([
      query(workforce + [
        "SELECT w.DepartmentId AS department, CONVERT(char(7),v.WorkDate,23) AS month, SUM(v.ReportableHours) AS hours,",
        "SUM(v.HeldWorkHours) AS heldWorkHours, SUM(v.HolidayWorkHours) AS holidayWorkHours",
        "FROM dbo.ReportingWorkDays v JOIN Workforce w ON w.UserId = v.UserId",
        "WHERE v.WorkDate BETWEEN CONVERT(date,@from,23) AND CONVERT(date,@to,23)",
        " AND (@department IS NULL OR w.DepartmentId = @department)",
        "GROUP BY w.DepartmentId,CONVERT(char(7),v.WorkDate,23)",
      ].join(" "), params),
      query(workforce + [
        ", DepartmentLeave AS (",
        " SELECT w.DepartmentId, COALESCE(d.WorkDate,d.StartDate) AS FromDate, COALESCE(d.WorkDate,d.EndDate) AS ToDate,",
        " d.ApprovedLeaveHours, d.Issue",
        " FROM dbo.ReportingLeaveFacts d JOIN Workforce w ON w.UserId = d.UserId",
        " WHERE COALESCE(d.WorkDate,d.EndDate) >= CONVERT(date,@from,23)",
        " AND COALESCE(d.WorkDate,d.StartDate) <= CONVERT(date,@upcomingTo,23)",
        " AND (@department IS NULL OR w.DepartmentId = @department)",
        ") SELECT DepartmentId AS department, CONVERT(char(10),FromDate,23) AS [from],",
        "CONVERT(char(10),ToDate,23) AS [to], SUM(ApprovedLeaveHours) AS hours, Issue AS issue, COUNT(*) AS count",
        "FROM DepartmentLeave GROUP BY DepartmentId,FromDate,ToDate,Issue",
      ].join(" "), params),
      query("SELECT CONVERT(char(10), HolidayDate, 23) AS date, Name AS name FROM dbo.Holidays"),
    ]);

    res.json(buildAnalytics(window, departments, work, leave, holidays, selected));
  } catch (error) {
    console.error("Leadership analytics failed:", error.code || error.number || "unknown");
    res.status(500).json({ error: "Could not load executive analytics." });
  }
});

module.exports = router;
