import { Link } from "react-router-dom";
import MetricCard from "../../components/MetricCard.jsx";
import { EmployeeCell, PayrollPage, PayrollResult, PayrollTable, PayrollWarnings, hours, monthLabel } from "./PayrollUi.jsx";

export default function PayrollOverview() {
  return (
    <PayrollPage title="Payroll overview" description="Prepare and review approved time and leave records.">
      <PayrollResult>{({ period, summary, warnings, employees }) => {
        const { readyEmployees, reviewedEmployees } = summary;
        const percent = reviewedEmployees ? Math.round(readyEmployees / reviewedEmployees * 100) : 0;
        return (
          <>
            <section className="workspace-assistant payroll-readiness" aria-labelledby="payroll-readiness-title">
              <p className="workspace-assistant-label" id="payroll-readiness-title">{monthLabel(period.id)} pay period</p>
              <div className="payroll-progress-title"><strong>{reviewedEmployees ? percent + "%" : "—"}</strong>
                <span>{reviewedEmployees ? "Employees without export warnings" : "No payroll records in this period"}</span></div>
              <progress aria-label="Payroll readiness" value={readyEmployees} max={reviewedEmployees || 1} />
              <p>{readyEmployees} of {reviewedEmployees} employees with records have no export warnings.</p>
              <Link className="workspace-assistant-link" to="/payroll/exports">Review export</Link>
            </section>
            <dl className="workspace-metrics payroll-overview-metrics">
              <MetricCard label="Approved records" value={summary.approvedRecords} icon="overview" tone="success" />
              <MetricCard label="Approved working hours" value={hours(summary.workingHours)} icon="clock" tone="chart" />
              <MetricCard label="Unconfirmed timesheets" value={summary.unconfirmed} icon="pending" tone="pending" />
              <MetricCard label="Approved leave hours" value={hours(summary.leaveHours)} icon="calendar" tone="success" />
            </dl>
            <section className="workspace-card workspace-section">
              <h2>Payroll records</h2>
              {employees.length ? <PayrollTable label="Payroll summary" headings={["Employee", "Approved working hours", "Approved leave hours"]}>
                {employees.map((row) => <tr key={row.employeeId}><EmployeeCell {...row} /><td>{hours(row.working)}</td><td>{hours(row.leave)}</td></tr>)}
              </PayrollTable> : <p className="workspace-empty">No approved records for this pay period.</p>}
            </section>
            <PayrollWarnings warnings={warnings} linked />
          </>
        );
      }}</PayrollResult>
    </PayrollPage>
  );
}
