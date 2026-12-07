import { useState } from "react";
import { addDays, dateKey, formatDate, fromDateKey, startOfWeek } from "../employee/employeeDates.js";
import ManagerPage, { NoTeam } from "./ManagerPage.jsx";
import { useManager } from "./ManagerDemoProvider.jsx";
import { teamDay } from "./managerDemo.js";
import { hours } from "./ManagerCharts.jsx";

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function DayIndicator({ day }) {
  if (day.holiday) return <span className="manager-calendar-indicator" data-state="holiday">Holiday</span>;
  if (!day.working) return null;
  if (day.away.length) return <span className="manager-calendar-indicator" data-state="leave">{day.away.some(({ leave }) => leave.days === 0.5) ? "½ day" : "Leave"}</span>;
  return <span className="manager-calendar-indicator" data-state="available">{day.available.length} available</span>;
}

export default function ManagerCalendar() {
  const { team, requests } = useManager();
  const [view, setView] = useState("Week");
  const [chosenDate, setSelected] = useState("");

  if (!team?.members.length) return <ManagerPage title="Team Calendar" description="See team availability and leave."><NoTeam /></ManagerPage>;
  const selected = chosenDate || team.today;
  const current = fromDateKey(selected);
  const firstOfMonth = new Date(current.getFullYear(), current.getMonth(), 1);
  const first = startOfWeek(view === "Week" ? current : firstOfMonth);
  const days = Array.from({ length: view === "Week" ? 7 : 42 }, (_, index) => {
    const date = addDays(first, index);
    return { date, day: teamDay(team, requests, dateKey(date)) };
  });
  const detail = teamDay(team, requests, selected);

  function move(delta) {
    const date = view === "Week" ? addDays(current, delta * 7) :
      new Date(current.getFullYear(), current.getMonth() + delta, 1);
    setSelected(dateKey(date));
  }

  const period = view === "Week" ?
    formatDate(days[0].day.date) + " – " + formatDate(days[6].day.date) :
    formatDate(selected, { month: "long", year: "numeric" });

  return (
    <ManagerPage title="Team Calendar" description={team.team + " · Approved leave, public holidays, and availability."}>
      <section className="workspace-card workspace-section">
        <div className="workspace-section-heading">
          <h2>{period}</h2>
          <div className="manager-segments" role="group" aria-label="Calendar view">
            {["Week", "Month"].map((option) => <button type="button" key={option} aria-pressed={view === option}
              onClick={() => setView(option)}>{option}</button>)}
          </div>
        </div>
        <div className="workspace-actions manager-calendar-controls">
          <button className="workspace-button-secondary" type="button" onClick={() => move(-1)}>Previous {view.toLowerCase()}</button>
          <button className="workspace-button-secondary" type="button" onClick={() => setSelected(team.today)}>Today</button>
          <button className="workspace-button-secondary" type="button" onClick={() => move(1)}>Next {view.toLowerCase()}</button>
        </div>
        <div className="workspace-calendar manager-calendar" aria-label="Team calendar days">
          {weekdays.map((day) => <span className="workspace-calendar-weekday" key={day}>{day}</span>)}
          {days.map(({ date, day }) => (
            <button key={day.date} type="button" className="workspace-calendar-day"
              data-outside={view === "Month" && date.getMonth() !== current.getMonth()}
              aria-label={formatDate(day.date, { dateStyle: "full" }) + (day.holiday ? " · " + day.holiday.name : day.working ? " · " + day.available.length + " available, " + day.away.length + " on leave" : " · Non-working day")}
              aria-pressed={selected === day.date} aria-current={team.today === day.date ? "date" : undefined}
              onClick={() => setSelected(day.date)}>
              <span>{date.getDate()}</span><DayIndicator day={day} />
            </button>
          ))}
        </div>
        <div className="workspace-calendar-details" aria-live="polite">
          <h3>{formatDate(selected, { dateStyle: "full" })}</h3>
          {detail.holiday ? <p className="manager-warning">{detail.holiday.name} · No scheduled hours</p> :
            !detail.working ? <p className="workspace-muted">No scheduled hours.</p> :
              <ul className="workspace-list">
                {detail.members.map(({ id, name, leave, availableHours }) => (
                  <li key={id}><strong>{name}</strong><span>{leave ? (leave.days === 0.5 ? "Half-day leave · " + hours(availableHours) + " available" : "Approved leave") : "Available · " + hours(availableHours)}</span></li>
                ))}
              </ul>}
        </div>
      </section>
    </ManagerPage>
  );
}
