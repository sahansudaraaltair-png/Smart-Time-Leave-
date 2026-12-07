import { useState } from "react";
import { formatDate } from "../employee/employeeDates.js";
import ManagerPage, { NoTeam } from "./ManagerPage.jsx";
import { useManager } from "./ManagerDemoProvider.jsx";
import { CapacityChart, hours, percent } from "./ManagerCharts.jsx";
import { capacityWarning, teamWeek } from "./managerDemo.js";

export default function ManagerCapacity() {
  const { team, requests, metrics } = useManager();
  const [next, setNext] = useState(true);

  if (!team?.members.length) return <ManagerPage title="Team Capacity" description="Compare scheduled hours with team availability."><NoTeam /></ManagerPage>;
  const days = next ? metrics.nextWeek : teamWeek(team, requests, team.weekStart);
  const warnings = days.filter(({ holiday, ratio }) => holiday || (ratio != null && ratio < capacityWarning));
  const planned = days.reduce((sum, day) => sum + day.planned, 0);
  const available = days.reduce((sum, day) => sum + day.availableHours, 0);

  return (
    <ManagerPage title="Team Capacity" description={team.team + " · Compare estimated eight-hour workdays with approved leave and public holidays."}>
      <section className="workspace-card workspace-section">
        <div className="workspace-section-heading">
          <div><h2>{formatDate(days[0].date)} – {formatDate(days.at(-1).date)}</h2><p className="workspace-muted">{hours(available)} available of {hours(planned)} scheduled · {percent(planned ? available / planned : null)}</p></div>
          <div className="manager-segments" role="group" aria-label="Capacity period">
            <button type="button" aria-pressed={!next} onClick={() => setNext(false)}>This week</button>
            <button type="button" aria-pressed={next} onClick={() => setNext(true)}>Next week</button>
          </div>
        </div>
      </section>
      <CapacityChart days={days} />
      <section className="workspace-card workspace-section">
        <h2>Scheduling warnings</h2>
        {warnings.length ? <ul className="workspace-list">
          {warnings.map((day) => <li key={day.date}><strong>{formatDate(day.date)}</strong><span className="manager-warning">
            {day.holiday ? day.holiday.name + " · No scheduled hours" : percent(day.ratio) + " capacity · Below the 85% warning threshold"}
          </span></li>)}
        </ul> : <p className="workspace-muted">No scheduling warnings in this period.</p>}
      </section>
    </ManagerPage>
  );
}
