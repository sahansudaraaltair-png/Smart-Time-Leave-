import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Status } from "../employee/EmployeePage.jsx";
import { formatDate } from "../employee/employeeDates.js";
import ManagerPage, { NoTeam } from "./ManagerPage.jsx";
import { useManager } from "./ManagerDemoProvider.jsx";
import { canReview } from "./managerDemo.js";
import { hours } from "./ManagerCharts.jsx";

function dateRange({ start, end }) {
  return formatDate(start) + (start === end ? "" : " – " + formatDate(end));
}

function RequestDetails({ request, member, team, onDecide, onClose, saving }) {
  const heading = useRef(null);
  const reviewable = canReview(request);

  useEffect(() => {
    heading.current.focus();
  }, [request.id, request.status]);

  function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    onDecide(request, event.nativeEvent.submitter?.value, data.get("comment"));
  }

  return (
    <section className="workspace-card workspace-section manager-review" aria-labelledby="manager-request-heading">
      <div className="workspace-section-heading">
        <div>
          <h2 id="manager-request-heading" tabIndex={-1} ref={heading}>{member.name} · Timesheet</h2>
          <p className="workspace-muted">{team.team} · {dateRange(request)}</p>
        </div>
        <Status>{request.status}</Status>
      </div>
      <dl className="manager-checks">
        <div><dt>Confirmed working hours</dt><dd>{hours(request.hours)} in the submitted week</dd></div>
      </dl>
      {(request.unconfirmed || request.invalid) && <p className="manager-warning">Resolve invalid or unconfirmed entries before approval.</p>}
      {reviewable ? (
        <form className="workspace-form" onSubmit={submit}>
          <label>Manager comment (optional)<textarea name="comment" rows="3" maxLength={300} /></label>
          <div className="workspace-actions">
            <button type="submit" value="Approved" disabled={saving || request.unconfirmed || request.invalid}>Approve request</button>
            <button className="workspace-button-secondary manager-reject" type="submit" value="Rejected" disabled={saving}>Reject request</button>
            <button className="workspace-button-secondary" type="button" onClick={onClose}>Close review</button>
          </div>
        </form>
      ) : (
        <div className="manager-review-actions">
          <p><strong>Manager comment:</strong> {request.comment || "No comment recorded."}</p>
          <button className="workspace-button-secondary" type="button" onClick={onClose}>Close review</button>
        </div>
      )}
    </section>
  );
}

export default function ManagerApprovals() {
  const { team, requests, decide } = useManager();
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState("Needs review");
  const [employee, setEmployee] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [saving, setSaving] = useState(false);
  const resultsHeading = useRef(null);
  const selected = requests.find(({ id }) => id === params.get("request"));

  function openRequest(id) {
    setFeedback(null);
    setParams({ request: id });
  }

  function closeRequest() {
    setParams({});
    resultsHeading.current?.focus();
  }

  async function submitDecision(request, decision, comment) {
    if (!["Approved", "Rejected"].includes(decision) || typeof comment !== "string") return;
    if (saving) return;
    setSaving(true);
    const issue = await decide(request, decision, comment);
    setSaving(false);
    setFeedback({ error: Boolean(issue), text: issue || decision + " the timesheet." });
  }

  if (!team?.members.length) return <ManagerPage title="Approval Centre" description="Review submitted team timesheets."><NoTeam /></ManagerPage>;

  const members = new Map(team.members.map((member) => [member.id, member]));
  const statuses = ["Submitted", "Approved", "Rejected"];
  const filtered = requests.filter((request) =>
    (!employee || request.memberId === employee) &&
    (status === "All statuses" || (status === "Needs review" ? canReview(request) : request.status === status)));

  return (
    <ManagerPage title="Approval Centre" description={team.team + " · Review submitted team timesheets."}>
      {feedback && <p className={feedback.error ? "workspace-feedback error" : "workspace-feedback"} role={feedback.error ? "alert" : "status"}>{feedback.text}</p>}
      <section className="workspace-card workspace-section">
        <div className="workspace-section-heading">
          <h2 tabIndex={-1} ref={resultsHeading}>Submitted timesheets</h2>
          <div className="workspace-actions manager-approval-filters">
            <label className="workspace-filter">Employee<select value={employee} onChange={(event) => setEmployee(event.target.value)}>
              <option value="">All team members</option>
              {team.members.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}
            </select></label>
            <label className="workspace-filter">Status<select value={status} onChange={(event) => setStatus(event.target.value)}>
              {["Needs review", "All statuses", ...statuses].map((value) => <option key={value}>{value}</option>)}
            </select></label>
          </div>
        </div>
        {filtered.length ? (
          <div className="workspace-table-region" role="region" aria-label="Team timesheets" tabIndex={0}>
            <table className="workspace-table manager-approval-table">
              <thead><tr><th scope="col">Employee</th><th scope="col">Confirmed hours</th><th scope="col">Dates</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead>
              <tbody>{filtered.map((request) => (
                <tr key={request.id}>
                  <th scope="row">{members.get(request.memberId).name}</th>
                  <td>{hours(request.hours)}</td>
                  <td>{dateRange(request)}</td>
                  <td><Status>{request.status}</Status></td>
                  <td><button className="workspace-button-secondary" type="button"
                    aria-label={(canReview(request) ? "Review " : "View ") + request.type.toLowerCase() + " for " + members.get(request.memberId).name}
                    onClick={() => openRequest(request.id)}>{canReview(request) ? "Review" : "View"}</button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="workspace-empty">No timesheets match these filters.</p>}
      </section>
      {selected && <RequestDetails key={selected.id} request={selected} member={members.get(selected.memberId)}
        team={team} saving={saving} onDecide={submitDecision} onClose={closeRequest} />}
    </ManagerPage>
  );
}
