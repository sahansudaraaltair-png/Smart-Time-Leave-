import { EffortChart, Variance } from "./ProjectAnalytics.jsx";
import ProjectWorkspace, { ProjectFilters, useProjectWorkspace } from "./ProjectWorkspace.jsx";
import { employeeEffort, hours, projectEffort } from "./projectDemo.js";

export function EmployeeEffortTable({ rows }) {
  return (
    <div className="workspace-table-region" role="region" aria-label="Project effort by employee" tabIndex={0}>
      <table className="workspace-table project-effort-table">
        <thead><tr><th scope="col">Project</th><th scope="col">Employee</th><th scope="col">Planned</th>
          <th scope="col">Confirmed actual</th><th scope="col">Variance</th></tr></thead>
        <tbody>{rows.map(({ projectId, project, person, planned, actual, variance }) => (
          <tr key={projectId + ":" + person}>
            <th scope="row">{project}</th><td>{person}</td><td>{hours(planned)}</td>
            <td>{hours(actual)}</td><td><Variance value={variance} /></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

export default function PlannedVsActual() {
  const { demo, model, filters, update } = useProjectWorkspace();
  const rows = employeeEffort(model);

  return (
    <ProjectWorkspace title="Planned vs Actual" description="Compare planned hours with confirmed work by project and employee." demo={demo}>
      {demo && <ProjectFilters demo={demo} filters={filters} update={update} error={model.error} />}
      {!model.error && <>
        <EffortChart rows={model.effort.length ? projectEffort(model) : []} />
        <section className="workspace-card workspace-section">
          <h2>Effort by employee</h2>
          <p className="workspace-muted">Positive variance means confirmed effort is over plan.</p>
          {rows.length ? <EmployeeEffortTable rows={rows} /> : <p className="workspace-empty">No sample effort matches these filters.</p>}
        </section>
      </>}
    </ProjectWorkspace>
  );
}
