import { hours, percent, varianceLabel } from "./projectDemo.js";

export function EffortChart({ rows }) {
  const ceiling = Math.max(1, ...rows.flatMap(({ planned, actual }) => [planned, actual]));

  return (
    <figure className="workspace-card workspace-section project-chart" aria-labelledby="project-chart-title">
      <figcaption><h2 id="project-chart-title">Planned vs actual effort</h2></figcaption>
      {rows.length ? (
        <>
          <ul className="project-chart-groups">
            {rows.map(({ id, name, planned, actual }) => (
              <li key={id}>
                <div className="project-bar-pair" aria-hidden="true">
                  <span className="project-bar-planned" style={{ height: planned / ceiling * 100 + "%" }} />
                  <span className="project-bar-actual" style={{ height: actual / ceiling * 100 + "%" }} />
                </div>
                <span className="project-bar-label">{name}</span>
                <span className="project-bar-totals">{hours(planned)} planned · {hours(actual)} confirmed</span>
              </li>
            ))}
          </ul>
          <div className="project-chart-legend" aria-hidden="true">
            <span><i className="project-bar-planned" /> Planned</span>
            <span><i className="project-bar-actual" /> Confirmed actual</span>
          </div>
        </>
      ) : <p className="workspace-empty">No sample effort in the selected period.</p>}
    </figure>
  );
}

export function Variance({ value }) {
  return <span className="project-variance" data-over={value > 0}>
    {varianceLabel(value)}{value > 0 && <span className="project-variance-label"> over plan</span>}
  </span>;
}

export function CapacityIndicators({ capacity }) {
  return (
    <section className="workspace-card workspace-section">
      <h2>Resource availability</h2>
      {capacity.length ? (
        <ul className="project-capacity">
          {capacity.map(({ discipline, scheduled, available, people }) => (
            <li key={discipline}>
              <div><strong>{discipline}</strong><span>{percent(scheduled ? available / scheduled : null)}</span></div>
              {scheduled > 0 && <meter min={0} max={scheduled} value={available} aria-label={discipline + " available hours"} />}
              <p className="workspace-muted">{hours(available)} available of {hours(scheduled)} · {people} {people === 1 ? "person" : "people"}</p>
            </li>
          ))}
        </ul>
      ) : <p className="workspace-empty">No project resources match the selected filters.</p>}
    </section>
  );
}
