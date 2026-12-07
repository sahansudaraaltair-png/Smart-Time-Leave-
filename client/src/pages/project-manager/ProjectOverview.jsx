import MetricCard from "../../components/MetricCard.jsx";
import ProjectWorkspace, { useProjectWorkspace } from "./ProjectWorkspace.jsx";
import { CapacityIndicators, EffortChart, Variance } from "./ProjectAnalytics.jsx";
import { capacityByDiscipline, effortTotals, filterProjectData, hours, percent, projectEffort } from "./projectDemo.js";

export default function ProjectOverview() {
  const { demo } = useProjectWorkspace();
  if (!demo) return <ProjectWorkspace title="Project overview" description="Monitor delivery effort and resource availability." demo={null} />;

  const effort = filterProjectData(demo, { ...demo.effortRange, project: "" });
  const availability = filterProjectData(demo, { ...demo.availabilityRange, project: "" });
  const rows = projectEffort(effort);
  const totals = effortTotals(effort.effort);
  const capacity = capacityByDiscipline(availability, demo.availabilityRange.from, demo.availabilityRange.to);
  const scheduled = capacity.reduce((sum, item) => sum + item.scheduled, 0);
  const available = capacity.reduce((sum, item) => sum + item.available, 0);

  return (
    <ProjectWorkspace title="Project overview" description="Monitor this week’s delivery effort and next week’s project resource availability." demo={demo}>
      <dl className="workspace-metrics project-overview-metrics">
        <MetricCard label="Active projects" value={String(demo.projects.filter(({ status }) => status === "Active").length).padStart(2, "0")} icon="overview" tone="chart" />
        <MetricCard label="Planned effort" value={hours(totals.planned)} icon="calendar" tone="chart" />
        <MetricCard label="Confirmed effort" value={hours(totals.actual)} icon="clock" tone="chart" />
        <MetricCard label="Available capacity" value={percent(scheduled ? available / scheduled : null)} icon="user" tone="success" />
      </dl>
      <p className="project-variance-summary">Effort variance <Variance value={totals.variance} /></p>
      <EffortChart rows={rows} />
      <CapacityIndicators capacity={capacity} />
    </ProjectWorkspace>
  );
}
