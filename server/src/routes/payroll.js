const express = require("express");
const { authenticate, requireRole } = require("../middleware/auth");
const { query } = require("../db");
const { payPeriod, buildPayrollRecords, payrollCsv } = require("../payroll/records");

const router = express.Router();

function readPeriod(send) {
  return async (req, res) => {
    res.set("Cache-Control", "no-store");
    const period = payPeriod(req.query.period);
    if (!period) return res.status(400).json({ error: "Choose a valid pay period in YYYY-MM format." });

    try {
      const currentRoles = await query(
        "SELECT u.UserId FROM dbo.Users u JOIN dbo.Roles r ON r.RoleId = u.RoleId WHERE u.UserId = @actor AND u.IsActive = 1 AND r.RoleName = N'Payroll'",
        { actor: req.user.id },
      );
      if (!currentRoles.length) return res.status(403).json({ error: "An active Payroll account is required." });
      // Clip by work and leave dates before grouping rows, since either record can span two pay periods.
      const params = { start: period.from, endExclusive: period.endExclusive };
      const [sheets, leave] = await Promise.all([
        query([
          "SELECT v.TimesheetId AS id, u.UserId AS employeeId, u.FullName AS employee, v.Status AS status,",
          "v.HasUnconfirmed AS hasUnconfirmed, v.HasInvalidWorkDate AS hasInvalidWorkDate, CONVERT(char(10),v.WeekStart,23) AS weekStart,",
          "CONVERT(char(10),DATEADD(day,6,v.WeekStart),23) AS weekEnd,",
          "SUM(CASE WHEN v.WorkDate >= CONVERT(date,@start,23) AND v.WorkDate < CONVERT(date,@endExclusive,23)",
          " THEN v.ReportableHours ELSE 0 END) AS hours,",
          "SUM(CASE WHEN v.WorkDate >= CONVERT(date,@start,23) AND v.WorkDate < CONVERT(date,@endExclusive,23)",
          " THEN v.HeldWorkHours ELSE 0 END) AS heldWorkHours,",
          "SUM(CASE WHEN v.WorkDate >= CONVERT(date,@start,23) AND v.WorkDate < CONVERT(date,@endExclusive,23)",
          " THEN v.HolidayWorkHours ELSE 0 END) AS holidayWorkHours",
          "FROM dbo.ReportingWorkDays v JOIN dbo.Users u ON u.UserId = v.UserId",
          "WHERE v.WeekStart < CONVERT(date,@endExclusive,23) AND DATEADD(day,7,v.WeekStart) > CONVERT(date,@start,23)",
          "GROUP BY v.TimesheetId,u.UserId,u.FullName,v.Status,v.HasUnconfirmed,v.HasInvalidWorkDate,v.WeekStart ORDER BY u.FullName,v.WeekStart",
        ].join(" "), params),
        query([
          "SELECT d.LeaveRequestId AS id, u.UserId AS employeeId, u.FullName AS employee, N'Approved' AS status,",
          "CONVERT(char(10),MIN(COALESCE(d.WorkDate,d.StartDate)),23) AS start,",
          "CONVERT(char(10),MAX(COALESCE(d.WorkDate,d.EndDate)),23) AS [end], SUM(d.ApprovedLeaveHours) AS hours,",
          "l.TypeName AS policy, d.Issue AS issue FROM dbo.ReportingLeaveFacts d JOIN dbo.Users u ON u.UserId = d.UserId",
          "JOIN dbo.LeaveTypes l ON l.LeaveTypeId = d.LeaveTypeId",
          "WHERE (d.WorkDate >= CONVERT(date,@start,23) AND d.WorkDate < CONVERT(date,@endExclusive,23))",
          "OR (d.WorkDate IS NULL AND d.StartDate < CONVERT(date,@endExclusive,23) AND d.EndDate >= CONVERT(date,@start,23))",
          "GROUP BY d.LeaveRequestId,u.UserId,u.FullName,l.TypeName,d.Issue ORDER BY u.FullName, start, id",
        ].join(" "), params),
      ]);
      return send(res, buildPayrollRecords(period, sheets, leave));
    } catch (error) {
      console.error("Payroll read failed:", error.code || error.number || "unknown");
      return res.status(500).json({ error: "Could not load payroll records." });
    }
  };
}

const guard = [authenticate, requireRole("Payroll")];
router.get("/records", guard, readPeriod((res, records) => res.json(records)));
// Re-read eligible rows for the download. An approval may have changed since the browser loaded its preview.
router.get("/export", guard, readPeriod((res, records) => {
  if (!records.exportRows.length) return res.status(409).json({ error: "There are no approved records to export for this period." });
  res.attachment("surge-payroll-" + records.period.id + ".csv");
  res.type("text/csv");
  return res.send("\ufeff" + payrollCsv(records));
}));

module.exports = router;
