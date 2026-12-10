import { dateLabel, hours, monthLabel, percent } from "./LeadershipUi.jsx";

const chartWidth = 600;
const chartHeight = 180;
const chartTop = 6;
const chartInset = 4;

function ceiling(values, base) {
  const peak = Math.max(base, ...values);
  return Math.ceil(peak / base) * base;
}

export function ExecutiveTrend({ rows, title, mode, area = false }) {
  const utilisation = mode === "utilisation";
  const value = row => utilisation ? row.utilisation : row.available;
  const format = utilisation ? percent : hours;
  const label = row => utilisation ? monthLabel(row.month) : dateLabel(row.date);
  const fullLabel = row => utilisation ? monthLabel(row.month, true) : dateLabel(row.date);
  const maximum = ceiling(rows.map(value).filter(item => item != null), utilisation ? 1 : 8);
  const steps = [1, 0.75, 0.5, 0.25, 0];
  const xy = (row, index) => [
    chartInset + index * (chartWidth - 2 * chartInset) / Math.max(rows.length - 1, 1),
    chartTop + (1 - value(row) / maximum) * (chartHeight - chartTop),
  ];
  // Break the line at withheld values so the chart shows a gap instead of interpolating missing data.
  const runs = [];
  let current = [];
  rows.forEach((row, index) => {
    if (value(row) == null) {
      if (current.length) runs.push(current);
      current = [];
    } else {
      current.push(xy(row, index));
    }
  });
  if (current.length) runs.push(current);

  return (
    <figure className="workspace-card workspace-section leadership-trend" data-mode={mode}>
      <figcaption><h2>{title}</h2></figcaption>
      {!runs.length && <p className="workspace-empty">No calculable values in this range.</p>}
      <ul className="workspace-sr-only">
        {rows.map((row) => <li key={row.month ?? row.date}>{fullLabel(row)}: {format(value(row))}</li>)}
      </ul>
      <div className="leadership-plot" aria-hidden="true">
        <div className="leadership-axis">{steps.map((tick) => <span key={tick}>{format(maximum * tick)}</span>)}</div>
        <div className="leadership-series">
          <svg viewBox={"0 0 " + chartWidth + " " + chartHeight} preserveAspectRatio="none" focusable="false">
            {steps.map((tick) => {
              const y = Math.min(chartHeight - 1, chartTop + (1 - tick) * (chartHeight - chartTop));
              return <line className="leadership-gridline" key={tick} x1="0" x2={chartWidth} y1={y} y2={y} vectorEffect="non-scaling-stroke" />;
            })}
            {runs.map((run) => {
              const points = run.map(pair => pair.join(",")).join(" ");
              return (
                <g key={run[0][0]}>
                  {area && run.length > 1 && <polygon className="leadership-area" points={run[0][0] + "," + chartHeight + " " + points + " " + run.at(-1)[0] + "," + chartHeight} />}
                  <polyline className="leadership-line" points={points} vectorEffect="non-scaling-stroke" />
                  {run.map(([x, y]) => <circle className="leadership-point" key={x} cx={x} cy={Math.min(y, chartHeight - 2)} r="2.5" />)}
                </g>
              );
            })}
          </svg>
          <div className="leadership-plot-labels" data-density={rows.length > 6 ? "dense" : "normal"}>
            {rows.map((row) => <span key={row.month ?? row.date}>{label(row)}</span>)}
          </div>
        </div>
      </div>
    </figure>
  );
}

export function DepartmentComparison({ rows, metric, title }) {
  const values = rows.map(row => row[metric]).filter(value => value != null);
  const maximum = ceiling(values, 1);
  return (
    <section className="workspace-card workspace-section">
      <h2>{title}</h2>
      {rows.length ? (
        <ul className="leadership-comparison">
          {rows.map((row) => (
            <li key={row.id}>
              <div><strong>{row.name}</strong><span>{percent(row[metric])}</span></div>
              <div className="leadership-comparison-track" aria-hidden="true">
                {row[metric] != null && <span data-low={row[metric] < 0.75 && metric === "capacity"}
                  style={{ width: Math.min(100, row[metric] / maximum * 100) + "%" }} />}
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="workspace-empty">No active employees in the selected scope.</p>}
    </section>
  );
}
