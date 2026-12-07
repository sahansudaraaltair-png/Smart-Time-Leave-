import WorkspaceIcon from "./WorkspaceIcon.jsx";

export default function MetricCard({ label, value, icon, tone }) {
  return (
    <div className="workspace-card workspace-metric">
      <span className="workspace-metric-icon" data-tone={tone}><WorkspaceIcon name={icon} /></span>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
