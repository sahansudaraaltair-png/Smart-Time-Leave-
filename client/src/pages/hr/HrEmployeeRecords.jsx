import { useState } from "react";
import { Status } from "../employee/EmployeePage.jsx";
import { HrPage, HrResult, HrTable, amount, useHrData } from "./HrUi.jsx";

function EmployeeDetail({ id }) {
  const result = useHrData("/api/hr/employees/" + id);
  return <HrResult result={result}>{({ employee, balances, history }) => (
    <>
      <section className="workspace-card workspace-section">
        <h2>{employee.name}</h2>
        <p className="workspace-muted">{employee.email} · {employee.role} · {employee.team || "No team"}</p>
        <h3>Leave balances</h3>
        {balances.length ? <HrTable label="Employee leave balances" headings={["Policy", "Year", "Entitled", "Used", "Pending", "Remaining"]}>
          {balances.map((row) => <tr key={row.id}><th scope="row">{row.policy}</th><td>{row.year}</td>
            <td>{amount(row.entitled)}</td><td>{amount(row.used)}</td><td>{amount(row.pending)}</td><td>{amount(row.remaining)}</td></tr>)}
        </HrTable> : <p className="workspace-muted">No leave balances assigned.</p>}
      </section>
      <section className="workspace-card workspace-section">
        <h2>Leave history</h2>
        {history.length ? <HrTable label="Employee leave history" headings={["Policy", "Start date", "End date", "Hours", "Status"]}>
          {history.map((row) => <tr key={row.id}><th scope="row">{row.policy}</th><td>{row.start}</td>
            <td>{row.end}</td><td>{amount(row.hours)}</td><td><Status>{row.status}</Status></td></tr>)}
        </HrTable> : <p className="workspace-empty">No leave requests recorded.</p>}
      </section>
    </>
  )}</HrResult>;
}

export default function HrEmployeeRecords() {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const result = useHrData("/api/hr/employees" + (search ? "?" + new URLSearchParams({ search }) : ""));

  return (
    <HrPage title="Employee Records" description="Find staff and review their leave history and balances.">
      <section className="workspace-card workspace-section">
        <h2>Employee directory</h2>
        <form className="hr-filter-fields" onSubmit={(event) => {
          event.preventDefault();
          setSelected(null);
          setSearch(new FormData(event.currentTarget).get("search").trim());
        }}>
          <label>Search employees<input type="search" name="search" maxLength="150" placeholder="Name, email or team" /></label>
          <button type="submit">Search</button>
        </form>
        <HrResult result={result}>{({ employees }) => employees.length ? (
          <HrTable label="Employee directory" headings={["Employee", "Team", "Role", "Status", "Action"]}>
            {employees.map(({ id, name, email, team, role, active }) => (
              <tr key={id}><th scope="row">{name}<span className="hr-secondary-text">{email}</span></th>
                <td>{team || "—"}</td><td>{role}</td><td>{active ? "Active" : "Inactive"}</td>
                <td><button className="workspace-button-secondary" type="button" aria-label={"View record for " + name}
                  onClick={() => setSelected(id)}>View record</button></td>
              </tr>
            ))}
          </HrTable>
        ) : <p className="workspace-empty">No employees match this search.</p>}</HrResult>
      </section>
      {selected && <EmployeeDetail key={selected} id={selected} />}
    </HrPage>
  );
}
