import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import EmployeePage, { Status } from "./EmployeePage.jsx";
import { useEmployee } from "./employeeDemo.jsx";
import { formatDate } from "./employeeDates.js";

export function RequestLeave() {
  const { data, submitLeave } = useEmployee();
  const [policyId, setPolicyId] = useState("");
  const [start, setStart] = useState("");
  const endDate = useRef(null);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const minimum = data?.today ?? "";
  const year = Number((start || minimum).slice(0, 4));
  const policies = data?.balances.filter(policy => policy.year === year) ?? [];
  const current = policies.find(policy => String(policy.id) === policyId) ?? policies[0];

  function clearFeedback() {
    setError("");
    setSubmitted(false);
  }

  function changeStartDate(event) {
    const value = event.target.value;
    setStart(value);
    if (value && (!endDate.current.value || endDate.current.value < value)) endDate.current.value = value;
  }

  async function submit(event) {
    event.preventDefault();
    if (saving || !current) return;
    const form = event.currentTarget;
    setSaving(true);
    const issue = await submitLeave(Object.fromEntries(new FormData(form)));
    setSaving(false);
    setError(issue);
    setSubmitted(!issue);
    if (!issue) {
      form.reset();
      setStart("");
    }
  }

  return (
    <EmployeePage title="Request Leave" description="Choose an assigned leave policy and submit your dates for Manager review.">
      <section className="workspace-card workspace-section workspace-form-card">
        <h2>New leave request</h2>
        {current
          ? <p className="workspace-muted">{current.remaining} days available · {current.pending} reserved · {current.used} used in {year}{current.noticeDays ? " · " + current.noticeDays + " days' notice required" : ""}.</p>
          : <p className="workspace-empty">No leave policy is assigned to you for {year}. Contact HR to assign a balance.</p>}
        <form className="workspace-form" onSubmit={submit} onInput={clearFeedback}>
          <label>Leave type
            <select name="policyId" value={current?.id ?? ""} disabled={!current || saving} onChange={event => setPolicyId(event.target.value)}>
              {!current && <option value="">No assigned policies</option>}
              {policies.map(policy => <option value={policy.id} key={policy.id}>{policy.name}</option>)}
            </select>
          </label>
          <div className="workspace-form-row">
            <label>Start date<input type="date" required name="start" min={minimum} onChange={changeStartDate} /></label>
            <label>End date<input type="date" required name="end" min={start || minimum} ref={endDate} /></label>
          </div>
          <label>Duration<select name="duration"><option value="full">Full day(s)</option><option value="half">Half day</option></select></label>
          <label>Reason (optional)<textarea name="reason" rows="3" maxLength={300} /></label>
          {error && <p className="error" role="alert">{error}</p>}
          {submitted && <p className="workspace-feedback" role="status">Leave request submitted. <Link to="/leave/history">View leave history</Link>.</p>}
          <div className="workspace-form-actions"><button type="submit" disabled={!current || saving}>{saving ? "Submitting…" : "Submit leave request"}</button></div>
        </form>
      </section>
    </EmployeePage>
  );
}

export function LeaveHistory() {
  const { requests, cancelLeave } = useEmployee();
  const [filter, setFilter] = useState("All statuses");
  const [feedback, setFeedback] = useState(null);
  const [saving, setSaving] = useState(false);
  const results = filter === "All statuses" ? requests : requests.filter(({ status }) => status === filter);

  async function cancel(recordId) {
    if (saving) return;
    setSaving(true);
    const error = await cancelLeave(recordId);
    setSaving(false);
    setFeedback({ error, text: error || "Leave request cancelled." });
  }

  return (
    <EmployeePage title="Leave History" description="Track Manager decisions and cancel pending requests.">
      <section className="workspace-card workspace-section">
        <div className="workspace-section-heading">
          <h2>Leave requests</h2>
          <label className="workspace-filter">Filter by status
            <select value={filter} onChange={event => setFilter(event.target.value)}>
              {["All statuses", "Pending", "Approved", "Rejected", "Cancelled"].map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
        </div>
        {feedback && <p className={feedback.error ? "workspace-feedback error" : "workspace-feedback"}
          role={feedback.error ? "alert" : "status"}>{feedback.text}</p>}
        {results.length ? (
          <div className="workspace-table-region" role="region" aria-label="Leave requests" tabIndex={0}>
            <table className="workspace-table workspace-leave-table">
              <thead><tr><th scope="col">Leave type</th><th scope="col">Dates</th><th scope="col">Days</th><th scope="col">Status</th><th scope="col">Manager comment</th><th scope="col">Action</th></tr></thead>
              <tbody>{results.map(({ id, recordId, category, start, end, days, status, comment }) => (
                <tr key={id}>
                  <th scope="row">{category}</th>
                  <td>{formatDate(start)}{end !== start && " – " + formatDate(end)}</td>
                  <td>{days}</td><td><Status>{status}</Status></td><td>{comment || "—"}</td>
                  <td>{status === "Pending" ? <button className="workspace-button-secondary" type="button" disabled={saving}
                    aria-label={"Cancel " + category.toLowerCase() + " leave for " + formatDate(start)}
                    onClick={() => cancel(recordId)}>Cancel</button> : "—"}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="workspace-empty">No requests match this status.</p>}
      </section>
    </EmployeePage>
  );
}
