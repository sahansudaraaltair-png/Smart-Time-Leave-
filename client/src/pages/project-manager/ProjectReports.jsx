import { useState } from "react";
import ProjectWorkspace, { ProjectFilters, useProjectWorkspace } from "./ProjectWorkspace.jsx";
import { EmployeeEffortTable } from "./ProjectEffortTable.jsx";
import { employeeEffort, effortTotals, hours, reportCsv } from "./projectDemo.js";
import { Variance } from "./ProjectAnalytics.jsx";

function downloadReport(rows, filters) {
  const file = new Blob(["\ufeff", reportCsv(rows, filters)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = "surge-demo-project-effort-" + filters.from + "-to-" + filters.to + ".csv";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ProjectReports() {
  const { demo, model, filters, update } = useProjectWorkspace();
  const [exported, setExported] = useState(null);
  const filterSignature = JSON.stringify(filters);
  const rows = employeeEffort(model);
  const totals = effortTotals(model.effort);

  return (
    <ProjectWorkspace title="Project Reports" description="Review and export a read-only summary of confirmed project effort." demo={demo}>
      {demo && <ProjectFilters demo={demo} filters={filters} update={update} error={model.error} />}
      {!model.error && (
        <section className="workspace-card workspace-section">
          <div className="workspace-section-heading">
            <div><h2>Project effort report</h2>
              <p className="workspace-muted">{hours(totals.planned)} planned · {hours(totals.actual)} confirmed · <Variance value={totals.variance} /></p>
            </div>
            <button type="button" disabled={!rows.length} onClick={() => {
              downloadReport(rows, filters);
              setExported({ signature: filterSignature, message: "Demo CSV download started for " + rows.length + (rows.length === 1 ? " row." : " rows.") });
            }}>Export demo CSV</button>
          </div>
          {exported?.signature === filterSignature && <p className="workspace-feedback" role="status">{exported.message}</p>}
          {rows.length ? <EmployeeEffortTable rows={rows} /> : <p className="workspace-empty">No sample effort matches these filters.</p>}
          <p className="workspace-muted project-note">The CSV contains only the filtered project and employee totals shown here.</p>
        </section>
      )}
    </ProjectWorkspace>
  );
}
