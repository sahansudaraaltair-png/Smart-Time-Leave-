import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../../AuthContext.jsx";
import { buildProjectDemo, filterProjectData } from "./projectDemo.js";
import "./project-manager.css";

export function useProjectWorkspace(defaultRange = "effortRange") {
  const { user } = useAuth();
  // These are browser fixtures. A live API must enforce project assignment for every record and export.
  const [demo] = useState(() => buildProjectDemo(user.name));
  const [params, setParams] = useSearchParams();
  const base = demo?.[defaultRange];
  const filters = {
    project: params.get("project") ?? "",
    from: params.get("from") ?? base?.from ?? "",
    to: params.get("to") ?? base?.to ?? "",
  };

  function update(fields) {
    setParams(new URLSearchParams(fields), { replace: true });
  }

  return { demo, filters, update, model: filterProjectData(demo, filters) };
}

export function ProjectFilters({ demo, filters, update, error }) {
  return (
    <section className="workspace-card workspace-section project-filters" aria-label="Report filters">
      <form className="project-filter-fields" key={JSON.stringify(filters)} onSubmit={(event) => {
        event.preventDefault();
        update(Object.fromEntries(new FormData(event.currentTarget)));
      }}>
        <label>Project<select name="project" defaultValue={filters.project}>
          <option value="">All assigned projects</option>
          {demo.projects.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          {filters.project && !demo.projects.some(({ id }) => id === filters.project) && <option value={filters.project}>Unavailable project</option>}
        </select></label>
        <label>From<input type="date" name="from" defaultValue={filters.from} required /></label>
        <label>To<input type="date" name="to" defaultValue={filters.to} required /></label>
        <button type="submit">Apply filters</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}

export default function ProjectWorkspace({ title, description, demo, children }) {
  return (
    <main className="workspace-page project-workspace">
      <header className="workspace-page-heading">
        <h1>{title}</h1>
        <p className="workspace-intro">{description}</p>
      </header>
      <p className="workspace-demo-note"><strong>Demo data</strong> Sample project allocations and confirmed hours. Read-only.</p>
      {demo ? children : (
        <section className="workspace-card workspace-section">
          <h2>No demo projects assigned</h2>
          <p className="workspace-muted">Use a seeded Project Manager account to preview. Live project analytics are unavailable.</p>
        </section>
      )}
    </main>
  );
}
