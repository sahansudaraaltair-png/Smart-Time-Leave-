import MetricCard from "../../components/MetricCard.jsx";
import { DepartmentComparison, ExecutiveTrend } from "./LeadershipCharts.jsx";
import { LeadershipPage, LeadershipTable, MetricDefinitions, dateLabel, hours, monthLabel, percent } from "./LeadershipUi.jsx";

export function ExecutiveOverview() {
  return (
    <LeadershipPage title="Executive overview" description="Organisation-wide workforce intelligence from confirmed work and approved leave.">
      {({ summary, rows, trend }) => (
        <>
          <dl className="workspace-metrics leadership-metrics">
            <MetricCard label="Utilisation" value={percent(summary.utilisation)} icon="chart" tone="chart" />
            <MetricCard label="Available capacity" value={percent(summary.capacity)} icon="pending" tone="success" />
            <MetricCard label="Departments" value={String(summary.departments).padStart(2, "0")} icon="overview" tone="chart" />
            <MetricCard label="Confirmed hours" value={hours(summary.confirmedHours)} icon="clock" tone="chart" />
          </dl>
          <ExecutiveTrend rows={trend} title="Monthly utilisation trend" mode="utilisation" area />
          <DepartmentComparison rows={rows} metric="utilisation" title="Department utilisation" />
          <MetricDefinitions />
        </>
      )}
    </LeadershipPage>
  );
}

export function Utilisation() {
  return (
    <LeadershipPage title="Utilisation" description="Compare confirmed hours against available capacity across months and departments.">
      {({ rows, trend }) => (
        <>
          <ExecutiveTrend rows={trend} title="Six-month utilisation" mode="utilisation" />
          <DepartmentComparison rows={rows} metric="utilisation" title="Department comparison" />
          <section className="workspace-card workspace-section">
            <h2>Monthly totals</h2>
            <LeadershipTable label="Monthly utilisation totals" headings={["Month", "Confirmed work", "Utilisation"]}>
              {trend.map((row) => <tr key={row.month}><th scope="row">{monthLabel(row.month, true)}</th><td>{hours(row.confirmedHours)}</td><td>{percent(row.utilisation)}</td></tr>)}
            </LeadershipTable>
          </section>
        </>
      )}
    </LeadershipPage>
  );
}

export function CapacityOverview() {
  return (
    <LeadershipPage title="Capacity Overview" description="Review department capacity and the next ten weekdays of workforce availability.">
      {({ rows, upcoming }) => (
        <>
          <DepartmentComparison rows={rows} metric="capacity" title="Available capacity by department" />
          <ExecutiveTrend rows={upcoming} title="Upcoming available workforce hours" mode="availability" area />
          <section className="workspace-card workspace-section">
            <h2>Upcoming availability</h2>
            <p className="workspace-muted">Starts after today, independent of the historical reporting month. Public holidays have no scheduled hours. A dash marks unavailable calculations.</p>
            <LeadershipTable label="Upcoming workforce availability" headings={["Date", "Scheduled hours", "Available hours", "Availability", "Public holiday"]}>
              {upcoming.map((row) => (
                <tr key={row.date}><th scope="row">{dateLabel(row.date)}</th><td>{hours(row.planned)}</td>
                  <td>{hours(row.available)}</td><td>{percent(row.capacity)}</td><td>{row.holiday || "—"}</td></tr>
              ))}
            </LeadershipTable>
          </section>
        </>
      )}
    </LeadershipPage>
  );
}

export function ExecutiveReports() {
  return (
    <LeadershipPage title="Executive Reports" description="Review aggregate department totals for the selected reporting period.">
      {({ rows, summary }) => (
        <>
          <section className="workspace-card workspace-section">
            <h2>Department reporting summary</h2>
            {rows.length ? <LeadershipTable label="Department reporting summary" headings={["Department", "Active employees", "Confirmed work", "Holiday work included", "Work held", "Scheduled capacity", "Approved leave", "Available capacity", "Utilisation"]}>
              {[...rows, { ...summary, id: "total", name: "Selected scope total" }].map((row) => (
                <tr key={row.id} className={row.id === "total" ? "leadership-total" : undefined}>
                  <th scope="row">{row.name}</th><td>{row.headcount}</td><td>{hours(row.confirmedHours)}</td>
                  <td>{hours(row.holidayWorkHours)}</td><td>{hours(row.heldWorkHours)}</td><td>{hours(row.planned)}</td><td>{hours(row.approvedLeave)}</td><td>{hours(row.available)}</td>
                  <td>{percent(row.utilisation)}</td>
                </tr>
              ))}
            </LeadershipTable> : <p className="workspace-empty">No active employees in the selected scope.</p>}
          </section>
          <MetricDefinitions />
        </>
      )}
    </LeadershipPage>
  );
}
