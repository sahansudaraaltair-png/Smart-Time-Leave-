import { useState } from "react";
import { EmployeeCell, PayrollPage, PayrollResult, PayrollTable, WarningTable, employeeMatches, hours } from "./PayrollUi.jsx";

export function ApprovedTimesheets() {
  const [search, setSearch] = useState("");
  const [show, setShow] = useState("all");
  return (
    <PayrollPage title="Approved Timesheets" description="Review approved hours and the sheets excluded from payroll.">
      <section className="workspace-card workspace-section payroll-filter">
        <label>Search employees<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name or employee ID" /></label>
        <label>Show<select value={show} onChange={(event) => setShow(event.target.value)}>
          <option value="all">Approved and excluded</option><option value="approved">Approved only</option><option value="excluded">Excluded only</option>
        </select></label>
      </section>
      <PayrollResult>{({ approvedTimesheets, warnings }) => {
        const approved = approvedTimesheets.filter((row) => employeeMatches(row, search));
        const excluded = warnings.filter((row) => row.kind === "Timesheet" && employeeMatches(row, search));
        return (
          <>
            {show !== "excluded" && <section className="workspace-card workspace-section">
              <h2>Approved working hours</h2>
              {approved.length ? <PayrollTable label="Approved timesheets" headings={["Employee", "Week start", "Dates included", "Working hours", "Holiday work included"]}>
                {approved.map((row) => <tr key={row.id}><EmployeeCell {...row} /><td>{row.weekStart}</td>
                  <td>{row.from} – {row.to}</td><td>{hours(row.hours)}</td><td>{hours(row.holidayWorkHours)}</td></tr>)}
              </PayrollTable> : <p className="workspace-empty">No approved working hours match these filters.</p>}
            </section>}
            {show !== "approved" && <section className="workspace-card workspace-section">
              <h2>Excluded timesheets and held hours</h2>
              {excluded.length ? <WarningTable rows={excluded} label="Excluded timesheets" /> :
                <p className="workspace-empty">No excluded timesheets match these filters.</p>}
            </section>}
          </>
        );
      }}</PayrollResult>
    </PayrollPage>
  );
}

export function ApprovedLeave() {
  const [search, setSearch] = useState("");
  const [policy, setPolicy] = useState("");
  return (
    <PayrollPage title="Approved Leave" description="Review approved leave hours separately from working hours.">
      <PayrollResult>{({ approvedLeave, warnings }) => {
        const policies = [...new Set(approvedLeave.map((row) => row.policy))];
        const activePolicy = policies.includes(policy) ? policy : "";
        const records = approvedLeave.filter((row) => employeeMatches(row, search) && (!activePolicy || row.policy === activePolicy));
        const excluded = warnings.filter((row) => row.kind === "Leave" && employeeMatches(row, search));
        return (
          <>
            <section className="workspace-card workspace-section payroll-filter">
              <label>Search employees<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name or employee ID" /></label>
              <label>Leave type<select value={activePolicy} onChange={(event) => setPolicy(event.target.value)}>
                <option value="">All leave types</option>{policies.map((name) => <option key={name}>{name}</option>)}
              </select></label>
            </section>
            <section className="workspace-card workspace-section">
              <h2>Approved leave records</h2>
              {records.length ? <PayrollTable label="Approved leave records" headings={["Employee", "Leave type", "From", "To", "Approved leave hours"]}>
                {records.map((row) => <tr key={row.id}><EmployeeCell {...row} /><td>{row.policy}</td>
                  <td>{row.from}</td><td>{row.to}</td><td>{hours(row.hours)}</td></tr>)}
              </PayrollTable> : <p className="workspace-empty">No approved leave matches these filters.</p>}
            </section>
            {excluded.length > 0 && <section className="workspace-card workspace-section">
              <h2>Leave requiring review</h2><WarningTable rows={excluded} label="Excluded leave records" />
            </section>}
          </>
        );
      }}</PayrollResult>
    </PayrollPage>
  );
}
