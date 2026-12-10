import { useState } from "react";
import EmployeePage from "./EmployeePage.jsx";
import { useEmployee } from "./employeeDemo.jsx";
import { addDays, dateKey, formatDate, fromDateKey, startOfWeek } from "./employeeDates.js";

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function EmployeeCalendar() {
  const { data } = useEmployee();
  const [selectedMonth, setMonth] = useState(null);
  const [selectedDate, setSelected] = useState("");
  if (!data) return <EmployeePage title="My Calendar" description="See public holidays for the selected month." />;
  const today = fromDateKey(data.today);
  const month = selectedMonth || new Date(today.getFullYear(), today.getMonth(), 1);
  const selected = selectedDate || data.today;
  const first = startOfWeek(month);
  const todayKey = dateKey(today);
  const selectedHoliday = data.holidays.find(holiday => holiday.date === selected);

  function moveMonth(delta) {
    const next = new Date(month.getFullYear(), month.getMonth() + delta, 1);
    setMonth(next);
    setSelected(dateKey(next));
  }

  return (
    <EmployeePage title="My Calendar" description="See public holidays for the selected month.">
      <section className="workspace-card workspace-section">
        <div className="workspace-section-heading">
          <h2>{new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(month)}</h2>
          <div className="workspace-actions">
            <button className="workspace-button-secondary" type="button" onClick={() => moveMonth(-1)}>Previous month</button>
            <button className="workspace-button-secondary" type="button" onClick={() => moveMonth(1)}>Next month</button>
          </div>
        </div>
        <div className="workspace-calendar" aria-label="Calendar days">
          {weekdays.map((day) => <span className="workspace-calendar-weekday" key={day}>{day}</span>)}
          {Array.from({ length: 42 }, (_, index) => {
            const date = addDays(first, index);
            const key = dateKey(date);
            const holiday = data.holidays.find(item => item.date === key);
            const isOtherMonth = date.getMonth() !== month.getMonth();
            return (
              <button key={key} type="button" className="workspace-calendar-day"
                data-outside={isOtherMonth} aria-current={key === todayKey ? "date" : undefined}
                aria-pressed={key === selected}
                aria-label={formatDate(key, { dateStyle: "full" }) + (holiday ? ", " + holiday.name : "")}
                onClick={() => setSelected(key)}>
                {date.getDate()}
                {holiday && <span className="workspace-calendar-dot" aria-hidden="true"
                  data-status="holiday" />}
              </button>
            );
          })}
        </div>
        <div className="workspace-calendar-details" aria-live="polite">
          <h3>{formatDate(selected, { dateStyle: "full" })}</h3>
          <p className="workspace-muted">{selectedHoliday ? "Public holiday · " + selectedHoliday.name : "No public holiday on this date."}</p>
        </div>
      </section>
    </EmployeePage>
  );
}
