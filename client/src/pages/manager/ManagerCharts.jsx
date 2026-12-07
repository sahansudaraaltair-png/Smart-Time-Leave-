import { formatDate } from "../employee/employeeDates.js";
import { capacityWarning } from "./managerDemo.js";

const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
export const hours = (value) => number.format(value) + "h";
export const percent = (value) => value == null ? "—" : Math.round(value * 100) + "%";

export function CapacityChart({ days, title = "Weekly team capacity" }) {
  return (
    <figure className="workspace-card workspace-section manager-chart">
      <figcaption><h2>{title}</h2></figcaption>
      <ul className="manager-chart-bars">
        {days.map(({ date, ratio, holiday, availableHours }) => {
          const day = formatDate(date, { weekday: "short" });
          const value = holiday ? "Holiday" : percent(ratio);
          const height = ratio == null ? 4 : Math.max(4, ratio * 100);
          return (
            <li key={date} data-warning={ratio != null && ratio < capacityWarning} data-holiday={Boolean(holiday)}>
              <span className="manager-chart-value">{value}</span>
              <span className="manager-chart-track" aria-hidden="true"><span style={{ height: height + "%" }} /></span>
              <span>{day}</span>
              <span className="workspace-sr-only">{holiday ? holiday.name : hours(availableHours) + " available"}</span>
            </li>
          );
        })}
      </ul>
    </figure>
  );
}
