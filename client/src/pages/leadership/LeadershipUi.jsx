import { useLeadership } from "./LeadershipProvider.jsx";
import "./leadership.css";

const formatHours = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
const monthShort = new Intl.DateTimeFormat(undefined, { month: "short", timeZone: "UTC" });
const monthFull = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric", timeZone: "UTC" });
const dateShort = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", timeZone: "UTC" });

export const hours = (value) => value == null ? "—" : formatHours.format(value) + "h";
export const percent = (value) => value == null ? "—" : Math.round(value * 100) + "%";
export const dateLabel = (key) => dateShort.format(new Date(key + "T00:00:00Z"));
export const monthLabel = (value, full = false) => (full ? monthFull : monthShort).format(new Date(value + "-01T00:00:00Z"));

export function LeadershipPage({ title, description, children }) {
  const { filters, departments, setFilters, data, loading, error, refresh } = useLeadership();

  function apply(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setFilters({ ...filters, month: fields.get("month"), department: fields.get("department") });
  }

  return (
    <main className="workspace-page leadership-workspace">
      <header className="workspace-page-heading">
        <h1>{title}</h1><p className="workspace-intro">{description}</p>
      </header>
      <form className="workspace-card workspace-section leadership-filters" key={filters.month + filters.department} onSubmit={apply}>
        <label>Reporting month<input type="month" name="month" defaultValue={filters.month} min="1900-01" max={filters.current} required /></label>
        <label>Department<select name="department" defaultValue={filters.department}>
          <option value="">All departments</option>
          {departments.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select></label>
        <button type="submit">Apply filters</button>
      </form>

      {loading ? <p role="status" className="workspace-muted">Loading aggregate metrics…</p> :
        error ? <div className="workspace-card workspace-section"><p className="error" role="alert">{error}</p><button type="button" onClick={refresh}>Try again</button></div> :
          data && <>
            <p className="leadership-period">Reporting period · {monthLabel(data.period.month, true)} · {dateLabel(data.period.from)} – {dateLabel(data.period.to)}</p>
            {data.summary.unresolved > 0 && (
              <p className="leadership-warning" role="status">Some approved leave could not be allocated reliably. Affected capacity and utilisation values are withheld.</p>
            )}
            {data.summary.heldWorkHours > 0 && (
              <p className="leadership-warning" role="status">{hours(data.summary.heldWorkHours)} of work on approved leave dates held for review.</p>
            )}
            {children(data)}
          </>}
    </main>
  );
}

export function LeadershipTable({ label, headings, children }) {
  return (
    <div className="workspace-table-region" role="region" aria-label={label} tabIndex={0}>
      <table className="workspace-table leadership-table">
        <thead><tr>{headings.map((heading) => <th key={heading} scope="col">{heading}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function MetricDefinitions() {
  return (
    <section className="workspace-card workspace-section leadership-definitions">
      <h2>How metrics are calculated</h2>
      <dl>
        <div><dt>Confirmed working hours</dt><dd>Confirmed work from approved timesheets, including approved holiday work. Leave entries, work on approved leave dates and sheets with unresolved flags are excluded.</dd></div>
        <div><dt>Scheduled capacity</dt><dd>Current active Employees × eight hours per weekday, excluding public holidays. Existing teams serve as departments in this report.</dd></div>
        <div><dt>Available capacity</dt><dd>Scheduled hours less approved leave that can be allocated to workdays. Capacity percentage is available ÷ scheduled hours.</dd></div>
        <div><dt>Utilisation</dt><dd>Confirmed working hours ÷ available hours. Organisation rates use total hours rather than an average of department percentages.</dd></div>
      </dl>
      <p className="workspace-muted">Historical capacity uses the current roster. The current month stops today, UTC. A dash means there is no valid denominator or insufficient leave allocation.</p>
    </section>
  );
}
