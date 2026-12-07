import { Link } from "react-router-dom";
import { useAuth } from "../../AuthContext.jsx";
import MetricCard from "../../components/MetricCard.jsx";
import WeeklyHoursChart from "../../components/WeeklyHoursChart.jsx";
import WorkspaceIcon from "../../components/WorkspaceIcon.jsx";
import EmployeePage from "./EmployeePage.jsx";
import { useEmployee } from "./employeeDemo.jsx";

export default function EmployeeOverview() {
  const { user } = useAuth();
  const { data, requests, visibleSuggestions, week } = useEmployee();
  const confirmedHours = data?.sheet?.hours ?? 0;
  const annual = data?.balances.find(policy => policy.year === Number(data.today.slice(0, 4)) && /^annual\b/i.test(policy.name));
  const pending = requests.filter(({ status }) => status === "Pending").length;
  const suggestions = visibleSuggestions.length;
  const firstName = user.name.trim().split(/\s+/)[0] || user.name;

  return (
    <EmployeePage title={"Welcome back, " + firstName + "."} description="Your workspace at a glance.">
      <dl className="workspace-metrics">
        <MetricCard label="Confirmed hours" value={confirmedHours + "h"} icon="clock" tone="chart" />
        <MetricCard label="Annual leave" value={annual ? annual.remaining + " days" : "—"} icon="calendar" tone="success" />
        <MetricCard label="Pending requests" value={String(pending).padStart(2, "0")} icon="pending" tone="pending" />
        <MetricCard label="Suggested entries" value={String(suggestions).padStart(2, "0")} icon="sparkle" tone="ai" />
      </dl>

      <section className="workspace-assistant">
        <p className="workspace-assistant-label"><WorkspaceIcon name="sparkle" /> Smart assistant · Demo</p>
        <h2>{suggestions ? "Sample time suggestions" : "No suggestions to review."}</h2>
        <p>{suggestions ? suggestions + (suggestions === 1 ? " suggested entry is ready for review." : " suggested entries are ready for review.") : "You can still enter your hours manually."}</p>
        <Link className="workspace-assistant-link" to={suggestions ? "/timesheets#suggestions" : "/timesheets"}>
          {suggestions ? "Review suggestions" : "Open timesheet"}
        </Link>
      </section>

      {week.length > 0 && <WeeklyHoursChart week={week} />}
    </EmployeePage>
  );
}
