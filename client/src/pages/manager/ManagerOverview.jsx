import { Link } from "react-router-dom";
import MetricCard from "../../components/MetricCard.jsx";
import { formatDate } from "../employee/employeeDates.js";
import ManagerPage, { NoTeam } from "./ManagerPage.jsx";
import { useManager } from "./ManagerDemoProvider.jsx";
import { canReview, leaveDays } from "./managerDemo.js";
import { CapacityChart, hours, percent } from "./ManagerCharts.jsx";

export default function ManagerOverview() {
  const { team, requests, metrics } = useManager();
  const description = "Manage approvals and workforce availability.";
  if (!team?.members.length) return <ManagerPage title="Team overview" description={description}><NoTeam /></ManagerPage>;

  const inbox = requests.filter(canReview);
  const names = new Map(team.members.map(({ id, name }) => [id, name]));
  return (
    <ManagerPage title="Team overview" description={description + " " + team.team + "."}>
      <dl className="workspace-metrics manager-overview-metrics">
        <MetricCard label="Pending approvals" value={String(metrics.pending).padStart(2, "0")} icon="pending" tone="pending" />
        <MetricCard label="Available today" value={metrics.today.available.length + " / " + team.members.length} icon="user" tone="success" />
        <MetricCard label="Overdue from last week" value={String(metrics.overdue).padStart(2, "0")} icon="clock" tone="rejected" />
        <MetricCard label="Next week capacity" value={percent(metrics.nextRatio)} icon="chart" tone="chart" />
      </dl>
      <div className="manager-overview-grid">
        <section className="workspace-card workspace-section">
          <h2>Employees on leave today</h2>
          {!metrics.today.working ? <p className="workspace-muted">No scheduled working hours today.</p> : (
            metrics.today.away.length ? <ul className="workspace-list">
              {metrics.today.away.map(({ id, name, leave }) => <li key={id}>{name}<span className="workspace-muted">{leave.days === 0.5 ? "Half day" : "Full day"}</span></li>)}
            </ul> : <p className="workspace-muted">No approved leave today.</p>
          )}
        </section>
        <section className="workspace-card workspace-section">
          <h2>Confirmed logged versus planned</h2>
          <p className="manager-stat">{hours(metrics.logged)} <span>/ {hours(metrics.planned)}</span></p>
          <p className="workspace-muted">{formatDate(team.weekStart)} – {formatDate(team.weekEnd)}</p>
        </section>
      </div>
      <section className="workspace-card workspace-section">
        <div className="workspace-section-heading">
          <h2>Approval inbox</h2><Link to="/manager/approvals">Open Approval Centre</Link>
        </div>
        {inbox.length ? <ul className="workspace-list">
          {inbox.map((request) => (
            <li key={request.id}>
              <div><strong>{names.get(request.memberId)}</strong>
                <p className="workspace-muted">{request.type === "Leave" ? request.category + " · " + leaveDays(request) : "Timesheet · " + hours(request.hours)}</p></div>
              <Link to={"/manager/approvals?tab=" + (request.type === "Leave" ? "leave" : "timesheets") + "&request=" + encodeURIComponent(request.id)}
                aria-label={"Review " + request.type.toLowerCase() + " for " + names.get(request.memberId)}>Review</Link>
            </li>
          ))}
        </ul> : <p className="workspace-muted">No pending team approvals.</p>}
      </section>
      <CapacityChart days={metrics.nextWeek} />
    </ManagerPage>
  );
}
