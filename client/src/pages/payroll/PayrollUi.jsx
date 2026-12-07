import { Link } from "react-router-dom";
import { usePayroll } from "./PayrollProvider.jsx";
import "./payroll.css";

const monthFormat = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric", timeZone: "UTC" });
const hourFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });

export function monthLabel(period) {
  return monthFormat.format(new Date(period + "-01T00:00:00Z"));
}

export function hours(value) {
  return hourFormat.format(value) + "h";
}

export function employeeMatches(row, search) {
  const value = search.trim().toLocaleLowerCase();
  return row.employee.toLocaleLowerCase().includes(value) || String(row.employeeId).includes(value);
}

export function PayrollPage({ title, description, children }) {
  const { period } = usePayroll();
  return (
    <main className="workspace-page payroll-workspace">
      <header className="workspace-page-heading payroll-heading">
        <div><h1>{title}</h1><p className="workspace-intro">{description}</p></div>
        <Link to="/payroll/periods" className="payroll-period-link">{monthLabel(period)}</Link>
      </header>
      {children}
    </main>
  );
}

export function PayrollResult({ children }) {
  const { data, error, loading, refresh } = usePayroll();
  if (loading) return <p className="workspace-muted" role="status">Loading payroll records…</p>;
  if (error) return <div className="workspace-card workspace-section">
    <p className="error" role="alert">{error}</p><button type="button" onClick={refresh}>Try again</button>
  </div>;
  return data ? children(data) : null;
}

export function PayrollTable({ label, headings, children }) {
  return (
    <div className="workspace-table-region" role="region" aria-label={label} tabIndex={0}>
      <table className="workspace-table payroll-table">
        <thead><tr>{headings.map((heading) => <th key={heading} scope="col">{heading}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function EmployeeCell({ employee, employeeId }) {
  return <th scope="row">{employee}<span className="payroll-secondary">ID {employeeId}</span></th>;
}

export function PayrollWarnings({ warnings, linked = false }) {
  if (!warnings.length) return null;
  return (
    <aside className="payroll-warning" aria-label="Payroll exclusions and holds">
      <strong>{warnings.length} {warnings.length === 1 ? "payroll warning" : "payroll warnings"}.</strong>
      <span>Review excluded records and held hours. Eligible hours on other dates can still be exported.</span>
      {linked && <Link to="/payroll/timesheets">Review timesheets</Link>}
    </aside>
  );
}

export function WarningTable({ rows, label = "Excluded payroll records" }) {
  return <PayrollTable label={label} headings={["Employee", "Record", "Start or week", "Status", "Reason excluded"]}>
    {rows.map((row) => <tr key={row.id}><EmployeeCell {...row} /><td>{row.kind}</td><td>{row.date}</td>
      <td>{row.status}</td><td className="payroll-excluded">{row.reason}</td></tr>)}
  </PayrollTable>;
}
