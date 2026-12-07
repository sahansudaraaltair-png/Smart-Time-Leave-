import { Link } from "react-router-dom";
import MetricCard from "../../components/MetricCard.jsx";
import { HrPage, HrResult, amount, useHrData } from "./HrUi.jsx";

const colors = ["var(--surge-chart)", "var(--surge-success)", "var(--surge-pending)", "var(--surge-ai)", "var(--surge-rejected)"];

export function Distribution({ entries }) {
  const total = entries.reduce((sum, item) => sum + Number(item.hours), 0);
  let cursor = 0;
  const legend = entries.map((entry, index) => {
    const start = cursor;
    const percent = total ? entry.hours / total * 100 : 0;
    cursor += percent;
    return { ...entry, percent, start, end: cursor, color: colors[index % colors.length] };
  });
  const stops = legend.map(({ color, start, end }) => color + " " + start + "% " + end + "%");

  return (
    <section className="workspace-card workspace-section">
      <h2>Leave distribution</h2>
      <p className="workspace-muted">Approved leave hours by type</p>
      {total > 0 ? (
        <div className="hr-distribution">
          <div className="hr-donut" aria-hidden="true" style={{ background: "conic-gradient(" + stops.join(", ") + ")" }}>
            <span><strong>{amount(total)}h</strong><small>Approved leave</small></span>
          </div>
          <ul className="hr-legend">
            {legend.map(({ policy, hours, percent, color }) => (
              <li key={policy}>
                <span><i aria-hidden="true" style={{ background: color }} />{policy}</span>
                <span>{amount(hours)}h · {amount(percent)}%</span>
              </li>
            ))}
          </ul>
        </div>
      ) : <p className="workspace-empty">No approved leave in this period.</p>}
    </section>
  );
}

export default function HrOverview() {
  const overview = useHrData("/api/hr/overview");
  return (
    <HrPage title="People & policies" description="Manage workforce leave administration.">
      <HrResult result={overview}>{({ counts, distribution, balances }) => (
        <>
          <dl className="workspace-metrics hr-overview-metrics">
            <MetricCard label="Active employees" value={counts.employees} icon="user" tone="chart" />
            <MetricCard label="Leave policies" value={counts.policies} icon="overview" tone="success" />
            <MetricCard label="On leave today" value={counts.onLeave} icon="calendar" tone="pending" />
            <MetricCard label="Policy updates (30 days)" value={counts.policyUpdates} icon="history" tone="ai" />
          </dl>
          <Distribution entries={distribution} />
          <section className="workspace-card workspace-section">
            <div className="workspace-section-heading">
              <h2>Employee leave balances</h2><Link to="/hr/balances">All balances</Link>
            </div>
            {balances.length ? <ul className="workspace-list">
              {balances.map(({ id, employee, policy, remaining }) => (
                <li key={id}><div><strong>{employee}</strong><p className="workspace-muted">{policy}</p></div><span>{amount(remaining)} days</span></li>
              ))}
            </ul> : <p className="workspace-empty">No balances for the current year.</p>}
          </section>
        </>
      )}</HrResult>
      <Link to="/hr">Open the HR area</Link>
    </HrPage>
  );
}
