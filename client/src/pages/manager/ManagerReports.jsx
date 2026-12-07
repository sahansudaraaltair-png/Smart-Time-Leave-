import { useState } from "react";
import { formatDate } from "../employee/employeeDates.js";
import { Status } from "../employee/EmployeePage.jsx";
import ManagerPage, { NoTeam } from "./ManagerPage.jsx";
import { useManager } from "./ManagerDemoProvider.jsx";
import { hours } from "./ManagerCharts.jsx";

export default function ManagerReports() {
  const { team, requests } = useManager();
  const [employee, setEmployee] = useState("");

  if (!team?.members.length) return <ManagerPage title="Team Reports" description="Review confirmed time and submitted timesheet status."><NoTeam /></ManagerPage>;
  const members = team.members.filter(({ id }) => !employee || id === employee);
  const timesheets = new Map(requests.filter(({ type, start }) => type === "Timesheet" && start === team.weekStart).map((item) => [item.memberId, item]));
  const logged = members.reduce((sum, { id }) => sum + (timesheets.get(id)?.hours ?? 0), 0);
  const planned = members.reduce((sum, member) => sum + member.planned, 0);

  return (
    <ManagerPage title="Team Reports" description={team.team + " · Confirmed hours and submission status for the current week."}>
      <section className="workspace-card workspace-section">
        <div className="workspace-section-heading">
          <div><h2>Weekly hours and submissions</h2><p className="workspace-muted">{formatDate(team.weekStart)} – {formatDate(team.weekEnd)}</p></div>
          <label className="workspace-filter">Employee<select value={employee} onChange={(event) => setEmployee(event.target.value)}>
            <option value="">All team members</option>
            {team.members.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select></label>
        </div>
        <div className="workspace-table-region" role="region" aria-label="Team report" tabIndex={0}>
          <table className="workspace-table manager-report-table">
            <thead><tr><th scope="col">Employee</th><th scope="col">Confirmed hours</th><th scope="col">Planned hours</th><th scope="col">Timesheet status</th></tr></thead>
            <tbody>{members.map(({ id, name, planned: target }) => {
              const sheet = timesheets.get(id);
              const timesheetStatus = sheet?.status ?? "Not submitted";
              return <tr key={id}><th scope="row">{name}</th><td>{sheet ? hours(sheet.hours) : "—"}</td>
                <td>{hours(target)}</td><td><Status>{timesheetStatus}</Status></td></tr>;
            })}</tbody>
            <tfoot><tr><th scope="row">Total</th><td>{hours(logged)}</td><td>{hours(planned)}</td><td>—</td></tr></tfoot>
          </table>
        </div>
        <p className="workspace-muted manager-review-actions">Only confirmed hours are included. Unsubmitted entry details are private.</p>
      </section>
    </ManagerPage>
  );
}
