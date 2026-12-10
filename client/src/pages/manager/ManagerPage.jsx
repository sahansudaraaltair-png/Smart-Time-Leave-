import { WorkflowFeedback } from "../../components/workflowHooks.jsx";
import { useManager } from "./ManagerDemoProvider.jsx";
import "./manager.css";

export default function ManagerPage({ title, description, children }) {
  const records = useManager();
  return (
    <main className="workspace-page manager-workspace">
      <header className="workspace-page-heading">
        <h1>{title}</h1>
        <p className="workspace-intro">{description}</p>
      </header>
      <WorkflowFeedback {...records} />
      {records.data && children}
    </main>
  );
}

export function NoTeam() {
  return (
    <section className="workspace-card workspace-section">
      <h2>No direct reports assigned</h2>
      <p className="workspace-muted">Employees assigned to you will appear here.</p>
    </section>
  );
}
