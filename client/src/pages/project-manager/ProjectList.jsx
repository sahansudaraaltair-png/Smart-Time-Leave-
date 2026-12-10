import { Link } from "react-router-dom";
import ProjectWorkspace, { ProjectFilters, useProjectWorkspace } from "./ProjectWorkspace.jsx";
import { Variance } from "./ProjectAnalytics.jsx";
import { hours, projectEffort } from "./projectDemo.js";

export default function ProjectList() {
  const { demo, model, filters, update } = useProjectWorkspace();
  const rows = projectEffort(model);
  return (
    <ProjectWorkspace title="Projects" description="Review assigned projects, their allocations, and confirmed effort." demo={demo}>
      {demo && <ProjectFilters demo={demo} filters={filters} update={update} error={model.error} />}
      {!model.error && (
        <section className="workspace-card workspace-section">
          <h2>Assigned project summary</h2>
          {!model.effort.length && <p className="workspace-muted">No sample effort is recorded for these dates.</p>}
          {rows.length ? (
            <div className="workspace-table-region" role="region" aria-label="Assigned project summary" tabIndex={0}>
              <table className="workspace-table project-summary-table">
                <thead><tr><th scope="col">Project</th><th scope="col">Status</th><th scope="col">Resources</th>
                  <th scope="col">Planned</th><th scope="col">Confirmed actual</th><th scope="col">Variance</th></tr></thead>
                <tbody>{rows.map(({ id, name, kind, allocations, status, planned, actual, variance }) => (
                  <tr key={id}>
                    <th scope="row">
                      <Link to={"/project-manager/effort?" + new URLSearchParams({ ...filters, project: id })}>{name}</Link>
                      <span className="project-table-detail">{kind}</span>
                    </th>
                    <td>{status}</td><td>{new Set(allocations.map(({ person }) => person)).size}</td>
                    <td>{hours(planned)}</td><td>{hours(actual)}</td><td><Variance value={variance} /></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <p className="workspace-empty">No assigned projects match these filters.</p>}
        </section>
      )}
    </ProjectWorkspace>
  );
}
