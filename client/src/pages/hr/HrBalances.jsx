import { useState } from "react";
import { api } from "../../api.js";
import { HrEditDialog, HrPage, HrResult, HrTable, amount, calendarYear, useHrData } from "./HrUi.jsx";

const yearField = { type: "number", name: "year", label: "Year", min: 1900, max: 9998, required: true };
const emptyOption = { value: "", label: "Select an option" };

export default function HrBalances() {
  const [year, setYear] = useState(calendarYear);
  const [editing, setEditing] = useState(null);
  const [feedback, setFeedback] = useState("");
  const result = useHrData("/api/hr/balances?year=" + year);
  const employees = useHrData("/api/hr/employees");
  const policies = useHrData("/api/hr/policies");
  const assignees = employees.data?.employees.filter(({ active }) => active) ?? [];
  const leaveTypes = policies.data?.policies ?? [];
  const newFields = [
    { name: "employeeId", label: "Employee", required: true,
      options: [emptyOption, ...assignees.map(({ id, name, email }) => ({ value: id, label: name + " · " + email }))] },
    { name: "policyId", label: "Leave policy", required: true,
      options: [emptyOption, ...leaveTypes.map(({ id, name }) => ({ value: id, label: name }))] },
    { ...yearField, value: year },
  ];
  const editorFields = [
    ...(editing?.id ? [] : newFields),
    { name: "entitled", label: "Entitlement (days)", type: "number", value: editing?.entitled ?? 0,
      required: true, min: editing?.id ? editing.used + editing.pending : 0, max: 366, step: 0.1 },
    { name: "reason", label: "Reason for change", type: "textarea", maxLength: 250, required: true },
  ];

  async function save(form) {
    const body = { entitled: Number(form.entitled), reason: form.reason };
    if (!editing.id) Object.assign(body, { employeeId: Number(form.employeeId), policyId: Number(form.policyId), year: Number(form.year) });
    await api("/api/hr/balances" + (editing.id ? "/" + editing.id : ""), { method: editing.id ? "PUT" : "POST", body });
    if (!editing.id) setYear(Number(form.year));
    setEditing(null);
    setFeedback("Saved the balance and recorded the change in Audit Logs.");
    result.refresh();
  }

  return (
    <HrPage title="Leave Balances" description="Assign eligibility and adjust annual entitlements with an audit reason.">
      {feedback && <p className="workspace-feedback" role="status">{feedback}</p>}
      {(employees.error || policies.error) && <p className="workspace-feedback error" role="alert">Could not load assignment options. {employees.error || policies.error}</p>}
      <section className="workspace-card workspace-section">
        <div className="workspace-section-heading">
          <h2>Employee balances</h2>
          <button type="button" onClick={() => setEditing({})} disabled={!assignees.length || !leaveTypes.length}>Assign leave balance</button>
        </div>
        <form className="hr-filter-fields" onSubmit={(event) => {
          event.preventDefault();
          setYear(Number(new FormData(event.currentTarget).get("year")));
        }}>
          <label>Year<input type="number" name="year" defaultValue={year} key={year} min={1900} max={9998} required /></label>
          <button type="submit">Show year</button>
        </form>
        <p className="workspace-muted">Remaining equals entitlement minus used and pending days. Adjustments change entitlement only.</p>
        <HrResult result={result}>{({ balances }) => balances.length ? (
          <HrTable label="Leave balances" headings={["Employee", "Policy", "Entitled", "Used", "Pending", "Remaining", "Action"]}>
            {balances.map((row) => <tr key={row.id}><th scope="row">{row.employee}</th><td>{row.policy}</td>
              <td>{amount(row.entitled)}</td><td>{amount(row.used)}</td><td>{amount(row.pending)}</td><td>{amount(row.remaining)}</td>
              <td><button type="button" className="workspace-button-secondary" aria-label={"Adjust " + row.policy + " balance for " + row.employee}
                onClick={() => setEditing(row)}>Adjust</button></td></tr>)}
          </HrTable>
        ) : <p className="workspace-empty">No leave balances for this year.</p>}</HrResult>
      </section>
      {editing && <HrEditDialog title={editing.id ? "Adjust balance for " + editing.employee + " · " + editing.policy : "Assign leave balance"}
        fields={editorFields} onSave={save} onClose={() => setEditing(null)} />}
    </HrPage>
  );
}
