import EmployeePage, { Status } from "./EmployeePage.jsx";
import { useEmployee } from "./employeeDemo.jsx";

const description = {
  Calendar: "Sample meeting titles and durations used for suggested hours.",
  Jira: "Sample work items used for suggested hours.",
};

export default function EmployeeSources() {
  const { sources, toggleSource } = useEmployee();

  return (
    <EmployeePage title="Privacy & Sources" description="Control which sample sources appear in your workspace."
      notice="Calendar and Jira are simulated. This app does not connect to or read either service. Settings reset when you reload or sign out.">
      <section className="workspace-card workspace-section">
        <h2>Demo sources</h2>
        <p className="workspace-muted">Pausing a source hides its suggestions until you enable it again.</p>
        <ul className="workspace-list">
          {Object.entries(sources).map(([source, enabled]) => (
            <li key={source}>
              <div><strong>{source}</strong><p className="workspace-muted">{description[source]}</p></div>
              <div className="workspace-actions">
                <Status>{enabled ? "Enabled" : "Paused"}</Status>
                <button type="button" className="workspace-button-secondary"
                  onClick={() => toggleSource(source)}>{enabled ? "Pause" : "Enable"} {source} demo</button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </EmployeePage>
  );
}
