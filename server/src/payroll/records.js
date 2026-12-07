function payPeriod(value) {
  if (typeof value !== "string" || !/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/.test(value)) return null;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5));
  if (year > 9998) return null;
  return {
    id: value,
    from: value + "-01",
    to: new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10),
    endExclusive: new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10),
  };
}

const leaveIssues = {
  Allocation: "Approved leave needs a reliable daily allocation",
  Overlap: "Approved leave overlaps another request",
  Holiday: "Approved leave falls on a public holiday",
};

function buildPayrollRecords(period, sheets, leaveRequests) {
  const approvedTimesheets = [];
  const approvedLeave = [];
  const warnings = [];

  for (const sheet of sheets) {
    const unconfirmed = Boolean(sheet.hasUnconfirmed);
    if (unconfirmed || sheet.hasInvalidWorkDate || sheet.status !== "Approved") {
      warnings.push({
        id: "T-" + sheet.id, employeeId: sheet.employeeId, employee: sheet.employee,
        date: sheet.weekStart, kind: "Timesheet", status: sheet.status, unconfirmed,
        reason: unconfirmed
          ? (sheet.status !== "Approved" ? "Unapproved sheet with unconfirmed entries" : "Sheet contains unconfirmed entries")
          : sheet.hasInvalidWorkDate ? "Sheet contains a work date outside its week" : "Timesheet is not approved",
      });
      continue;
    }
    // A leave conflict holds only the affected dates. Other eligible work still appears in the export.
    if (Number(sheet.heldWorkHours) > 0) {
      warnings.push({
        id: "T-" + sheet.id + "-overlap", employeeId: sheet.employeeId, employee: sheet.employee,
        date: sheet.weekStart, kind: "Timesheet", status: sheet.status, unconfirmed: false,
        reason: Number(sheet.heldWorkHours) + "h of work on approved leave dates held for review",
      });
    }
    if (Number(sheet.hours) > 0) {
      approvedTimesheets.push({
        id: "T-" + sheet.id, employeeId: sheet.employeeId, employee: sheet.employee, weekStart: sheet.weekStart,
        from: sheet.weekStart < period.from ? period.from : sheet.weekStart,
        to: sheet.weekEnd > period.to ? period.to : sheet.weekEnd,
        hours: Number(sheet.hours), holidayWorkHours: Number(sheet.holidayWorkHours) || 0,
      });
    }
  }

  for (const leave of leaveRequests) {
    if (leave.status !== "Approved" || leave.end < period.from || leave.start > period.to) continue;
    if (leave.issue) {
      warnings.push({
        id: "L-" + leave.id + "-" + leave.issue, employeeId: leave.employeeId, employee: leave.employee,
        date: leave.start < period.from ? period.from : leave.start, kind: "Leave", status: leave.status,
        unconfirmed: false, reason: leaveIssues[leave.issue] || "Approved leave requires review",
      });
      continue;
    }
    if (leave.start < period.from || leave.end > period.to || !(Number(leave.hours) > 0)) {
      warnings.push({
        id: "L-" + leave.id, employeeId: leave.employeeId, employee: leave.employee,
        date: leave.start, kind: "Leave", status: leave.status, unconfirmed: false,
        reason: leave.start < period.from || leave.end > period.to
          ? "Cross-period leave needs a daily allocation"
          : "Approved leave has no positive hours",
      });
    } else {
      approvedLeave.push({
        id: "L-" + leave.id, employeeId: leave.employeeId, employee: leave.employee,
        from: leave.start, to: leave.end, policy: leave.policy, hours: Number(leave.hours),
      });
    }
  }

  const exportRows = [
    ...approvedTimesheets.map(({ id, employeeId, employee, from, to, hours }) => ({
      id, employeeId, employee, from, to, kind: "Working hours", workingHours: hours, leaveHours: "", policy: "",
    })),
    ...approvedLeave.map(({ id, employeeId, employee, from, to, hours, policy }) => ({
      id, employeeId, employee, from, to, kind: "Leave", workingHours: "", leaveHours: hours, policy,
    })),
  ].sort((a, b) => a.employee.localeCompare(b.employee) || a.from.localeCompare(b.from) || a.id.localeCompare(b.id));

  const employees = new Map();
  for (const row of exportRows) {
    const summary = employees.get(row.employeeId) ?? { employeeId: row.employeeId, employee: row.employee, working: 0, leave: 0 };
    summary.working += Number(row.workingHours || 0);
    summary.leave += Number(row.leaveHours || 0);
    employees.set(row.employeeId, summary);
  }

  const affected = new Set(warnings.map(({ employeeId }) => employeeId));
  // Readiness counts employees with a record or warning this period. An employee with no submission may be absent.
  const reviewed = new Set([...employees.keys(), ...affected]);
  return {
    period: { id: period.id, from: period.from, to: period.to },
    approvedTimesheets, approvedLeave, warnings, exportRows, employees: [...employees.values()],
    summary: {
      approvedRecords: exportRows.length,
      workingHours: approvedTimesheets.reduce((total, row) => total + row.hours, 0),
      heldWorkHours: sheets.reduce((total, row) => total + (Number(row.heldWorkHours) || 0), 0),
      holidayWorkHours: approvedTimesheets.reduce((total, row) => total + row.holidayWorkHours, 0),
      leaveHours: approvedLeave.reduce((total, row) => total + row.hours, 0),
      unconfirmed: warnings.filter(({ unconfirmed }) => unconfirmed).length,
      reviewedEmployees: reviewed.size,
      readyEmployees: reviewed.size - affected.size,
    },
  };
}

function csvCell(value) {
  const text = String(value ?? "");
  // Preserve numeric hours and protect spreadsheet exports from formula-like text.
  const safe = typeof value === "string" && /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

function payrollCsv(records) {
  const header = ["Pay period", "Employee ID", "Employee", "Record type", "Record ID", "From", "To", "Approved working hours", "Approved leave hours", "Leave type"];
  const rows = records.exportRows.map((row) => [
    records.period.id, row.employeeId, row.employee, row.kind, row.id, row.from, row.to, row.workingHours, row.leaveHours, row.policy,
  ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

module.exports = { payPeriod, buildPayrollRecords, payrollCsv };
