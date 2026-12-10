import { currentMonth, usePayroll } from "./PayrollProvider.jsx";
import { PayrollPage, PayrollResult, monthLabel } from "./PayrollUi.jsx";

function recentMonths() {
  const [year, month] = currentMonth().split("-").map(Number);
  return Array.from({ length: 6 }, (_, index) => new Date(Date.UTC(year, month - index - 1, 1)).toISOString().slice(0, 7));
}

export default function PayPeriods() {
  const { period, setPeriod } = usePayroll();
  return (
    <PayrollPage title="Pay Periods" description="Select the calendar month used across all Payroll pages.">
      <section className="workspace-card workspace-section">
        <h2>Choose a month</h2>
        <form className="payroll-filter payroll-period-form" key={period} onSubmit={(event) => {
          event.preventDefault();
          setPeriod(new FormData(event.currentTarget).get("period"));
        }}>
          <label>Pay period<input name="period" type="month" min="1900-01" max="9998-12" defaultValue={period} required /></label>
          <button type="submit">Use pay period</button>
        </form>
        <PayrollResult>{({ period: selected }) => (
          <p className="workspace-muted">Selected dates: {selected.from} through {selected.to}, inclusive.</p>
        )}</PayrollResult>
      </section>
      <section className="workspace-card workspace-section">
        <h2>Recent periods</h2>
        <ul className="workspace-list">
          {[...new Set([period, ...recentMonths()])].sort().reverse().map((month) => (
            <li key={month}><span>{monthLabel(month)}</span>
              {month === period ? <span className="workspace-status" data-status="approved">Selected</span> :
                <button type="button" className="workspace-button-secondary" aria-label={"Select " + monthLabel(month)}
                  onClick={() => setPeriod(month)}>Select</button>}
            </li>
          ))}
        </ul>
      </section>
    </PayrollPage>
  );
}
