const ticks = [8, 6, 4, 2, 0];

export default function WeeklyHoursChart({ week }) {
  const maximum = Math.max(8, ...week.map(({ hours }) => Number(hours)));
  const scale = maximum > 8 ? [maximum, maximum * 0.75, maximum * 0.5, maximum * 0.25, 0] : ticks;

  return (
    <figure className="workspace-card workspace-chart" aria-labelledby="chart-title">
      <figcaption>
        <h2 id="chart-title">Confirmed working hours</h2>
        <p className="workspace-muted">Weekly progress</p>
      </figcaption>
      <p className="workspace-sr-only">{week.map(({ day, hours }) => day + ": " + Number(hours) + " hours").join(", ")}</p>
      <div className="workspace-chart-body" aria-hidden="true">
        <div className="workspace-chart-axis">
          {scale.map((tick) => <span key={tick}>{Number(tick.toFixed(1))}h</span>)}
        </div>
        <div className="workspace-chart-plot">
          <div className="workspace-chart-grid">
            {scale.map((tick) => <span key={tick} />)}
          </div>
          <div className="workspace-chart-bars">
            {week.map(({ date, day, hours }) => (
              <div className="workspace-chart-column" key={date}>
                <div className="workspace-chart-track">
                  <div className="workspace-chart-value"
                    style={{ height: Math.min(100, Math.max(0, Number(hours) / maximum * 100)) + "%" }} />
                </div>
                <span className="workspace-chart-day">{day}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </figure>
  );
}
