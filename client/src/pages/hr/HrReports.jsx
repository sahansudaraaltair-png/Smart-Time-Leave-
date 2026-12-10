import { useState } from "react";
import { HrPage, HrResult, HrTable, amount, calendarYear, useHrData } from "./HrUi.jsx";
import { Distribution } from "./HrOverview.jsx";
import { saveHrCsv } from "./hrCsv.js";

const balanceHeading = ["Employee ID", "Employee", "Team", "Leave type", "Year", "Entitled days", "Used days", "Pending days", "Remaining days"];
const historyHeading = ["Employee ID", "Employee", "Team", "Leave type", "Start date", "End date", "Hours", "Status"];

const workHeading = ["Employee ID", "Employee", "Team", "Reportable work hours", "Holiday work hours (included)", "Work hours held"];

export default function HrReports() {
  const [filters, setFilters] = useState(() => ({ year: String(calendarYear()), team: "", policy: "" }));
  const [feedback, setFeedback] = useState("");
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
  const result = useHrData("/api/hr/reports?" + query);
  const options = result.lastData;

  function exportReport(kind, data) {
    const balances = kind === "balances";
    const work = kind === "working-time";
    const rows = work
      ? data.workingTime.map(r => [r.employeeId, r.employee, r.team, r.hours, r.holidayWorkHours, r.heldWorkHours])
      : balances
        ? data.balances.map(r => [r.employeeId, r.employee, r.team, r.policy, r.year, r.entitled, r.used, r.pending, r.remaining])
        : data.history.map(r => [r.employeeId, r.employee, r.team, r.policy, r.start, r.end, r.hours, r.status]);
    saveHrCsv("surge-hr-" + kind + "-" + data.year + ".csv", work ? workHeading : balances ? balanceHeading : historyHeading, rows);
    setFeedback("Download started for " + rows.length + (rows.length === 1 ? " record." : " records."));
  }

  return (
    <HrPage title="HR Reports" description="Review approved working time, leave and balances.">
      <section className="workspace-card workspace-section">
        <h2>Report filters</h2>
        <form className="hr-filter-fields" onSubmit={(event) => {
          event.preventDefault();
          setFeedback("");
          setFilters(Object.fromEntries(new FormData(event.currentTarget)));
        }}>
          <label>Year<input type="number" name="year" defaultValue={filters.year} min={1900} max={9998} required /></label>
          <label>Team<select name="team" defaultValue={filters.team}>
            <option value="">All teams</option>
            {options?.teams.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select></label>
          <label>Leave policy<select name="policy" defaultValue={filters.policy}>
            <option value="">All policies</option>
            {options?.policies.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select></label>
          <button type="submit">Apply filters</button>
        </form>
      </section>
      <HrResult result={result}>{(data) => (
        <>
          {feedback && <p className="workspace-feedback" role="status">{feedback}</p>}
          <Distribution entries={data.distribution} />
          {data.leaveIssues > 0 && <p className="workspace-feedback" role="status">
            {data.leaveIssues} approved leave {data.leaveIssues === 1 ? "request has" : "requests have"} days excluded from totals because of a holiday, overlap, or missing allocation.
          </p>}
          <section className="workspace-card workspace-section">
            <h2>Approved working time</h2>
            <p className="workspace-muted">Work is filtered by year and team. Holiday work is included in the reportable total. Work on leave dates is held for review.</p>
            <div className="workspace-actions hr-export-actions">
              <button type="button" disabled={!data.workingTime.length} onClick={() => exportReport("working-time", data)}>Export working time CSV</button>
            </div>
            {data.workingTime.length ? <HrTable label="Approved working time" headings={["Employee", "Team", "Reportable hours", "Holiday work included", "Hours held"]}>
              {data.workingTime.map(row => <tr key={row.employeeId}><th scope="row">{row.employee}</th><td>{row.team || "—"}</td>
                <td>{amount(row.hours)}</td><td>{amount(row.holidayWorkHours)}</td><td>{amount(row.heldWorkHours)}</td></tr>)}
            </HrTable> : <p className="workspace-empty">No approved work matches the year and team.</p>}
          </section>
          <section className="workspace-card workspace-section">
            <h2>Employee balances</h2>
            <div className="workspace-actions hr-export-actions">
              <button type="button" disabled={!data.balances.length} onClick={() => exportReport("balances", data)}>Export balances CSV</button>
            </div>
            {data.balances.length ? <HrTable label="Reported balances" headings={["Employee", "Team", "Leave type", "Entitled", "Used", "Pending", "Remaining"]}>
              {data.balances.map((row) => <tr key={row.id}><th scope="row">{row.employee}</th><td>{row.team || "—"}</td>
                <td>{row.policy}</td><td>{amount(row.entitled)}</td><td>{amount(row.used)}</td>
                <td>{amount(row.pending)}</td><td>{amount(row.remaining)}</td></tr>)}
            </HrTable> : <p className="workspace-empty">No balances match those filters.</p>}
          </section>
          <section className="workspace-card workspace-section">
            <h2>Leave history</h2>
            <p className="workspace-muted">History shows each request in full under its start year. The leave distribution counts eligible approved days in the selected year.</p>
            <div className="workspace-actions hr-export-actions">
              <button type="button" disabled={!data.history.length} onClick={() => exportReport("leave-history", data)}>Export leave history CSV</button>
            </div>
            {data.history.length ? <HrTable label="Reported leave history" headings={["Employee", "Team", "Policy", "Start", "End", "Hours", "Status"]}>
              {data.history.map((row) => <tr key={row.id}><th scope="row">{row.employee}</th><td>{row.team || "—"}</td>
                <td>{row.policy}</td><td>{row.start}</td><td>{row.end}</td><td>{amount(row.hours)}</td><td>{row.status}</td></tr>)}
            </HrTable> : <p className="workspace-empty">No leave requests match those filters.</p>}
          </section>
        </>
      )}</HrResult>
    </HrPage>
  );
}
