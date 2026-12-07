import { WorkflowFeedback } from "../../components/workflowHooks.jsx";
import { useEmployee } from "./employeeDemo.jsx";

export default function EmployeePage({ title, description, children, notice }) {
  const records = useEmployee();
  return (
    <main className="workspace-page">
      <header className="workspace-page-heading">
        <h1>{title}</h1>
        <p className="workspace-intro">{description}</p>
      </header>
      {notice && <p className="workspace-demo-note"><strong>Demo data</strong> {notice}</p>}
      <WorkflowFeedback {...records} />
      {records.data && children}
    </main>
  );
}

export function Status({ children }) {
  return <span className="workspace-status" data-status={children.toLowerCase()}>{children}</span>;
}
