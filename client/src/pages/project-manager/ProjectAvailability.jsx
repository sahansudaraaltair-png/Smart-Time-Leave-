import { formatDate } from "../employee/employeeDates.js";
import ProjectWorkspace, { ProjectFilters, useProjectWorkspace } from "./ProjectWorkspace.jsx";
import { CapacityIndicators } from "./ProjectAnalytics.jsx";
import { capacityByDiscipline } from "./projectDemo.js";

export default function ProjectAvailability() {
  const { demo, model, filters, update } = useProjectWorkspace("availabilityRange");
  const source = new Map(model.people.map((person) => [person.id, person]));
  const capacity = model.error ? [] : capacityByDiscipline(model, filters.from, filters.to);
  const leave = [...model.leave].sort((a, b) => a.start.localeCompare(b.start));

  return (
    <ProjectWorkspace title="Team Availability" description="Check resource capacity and approved leave for your assigned projects." demo={demo}>
      {demo && <ProjectFilters demo={demo} filters={filters} update={update} error={model.error} />}
      {!model.error && <>
        <CapacityIndicators capacity={capacity} />
        <section className="workspace-card workspace-section">
          <h2>Approved leave in this period</h2>
          {leave.length ? (
            <div className="workspace-table-region" role="region" aria-label="Approved project resource leave" tabIndex={0}>
              <table className="workspace-table project-leave-table">
                <thead><tr><th scope="col">Resource</th><th scope="col">Discipline</th><th scope="col">Dates</th><th scope="col">Availability</th></tr></thead>
                <tbody>{leave.map(({ person, start, end, days }) => (
                  <tr key={person + ":" + start + ":" + end}>
                    <th scope="row">{source.get(person).name}</th><td>{source.get(person).discipline}</td>
                    <td>{formatDate(start)}{start !== end ? " – " + formatDate(end) : ""}</td>
                    <td>{days === 0.5 ? "Approved half-day leave" : "Approved leave"}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <p className="workspace-empty">No approved sample leave for these resources and dates.</p>}
          <p className="workspace-muted project-note">Capacity uses an eight-hour weekday in this demo and removes approved leave. Shared resources are counted once.</p>
        </section>
      </>}
    </ProjectWorkspace>
  );
}
