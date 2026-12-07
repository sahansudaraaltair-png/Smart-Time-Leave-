import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Status } from "../employee/EmployeePage.jsx";
import { formatDate } from "../employee/employeeDates.js";
import ManagerPage, { NoTeam } from "./ManagerPage.jsx";
import { useManager } from "./ManagerDemoProvider.jsx";
import { canReview, leaveDays, leaveReview } from "./managerDemo.js";
import { hours } from "./ManagerCharts.jsx";

function dateRange({ start, end }) {
  return formatDate(start) + (start === end ? "" : " – " + formatDate(end));
}

function RequestDetails({ request, member, team, requests, onDecide, onClose, saving }) {
  const heading = useRef(null);
  const reviewable = canReview(request);
  const leave = request.type === "Leave";
  const checks = leave ? leaveReview(team, requests, request) : null;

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
          <h2 id="manager-request-heading" tabIndex={-1} ref={heading}>{member.name} · {leave ? request.category : "Timesheet"}</h2>
          <p className="workspace-muted">{team.team} · {dateRange(request)}</p>
        </div>
        <Status>{request.status}</Status>
      </div>
      <dl className="manager-checks">
        <div><dt>Confirmed working hours</dt><dd>{hours(leave ? (request.confirmedWorkHours ?? 0) : request.hours)}{leave ? " in the requested period" : " in the submitted week"}</dd></div>
        {leave && <>
          <div><dt>Requested leave</dt><dd>{leaveDays(request)}{request.days === 0.5 ? " · Half day" : ""}</dd></div>
          <div><dt>Balance available for this decision</dt><dd>{checks.balance == null ? "No assigned balance" : checks.balance + " days"}</dd></div>
          <div><dt>Holiday check</dt><dd>{checks.holidays.length ? checks.holidays.map(({ name }) => name).join(", ") : "No public holidays in the range."}</dd></div>
          <div><dt>Team clashes</dt><dd>{checks.clashes.length ? checks.clashes.map((item) =>
            team.members.find(({ id }) => id === item.memberId)?.name + " (" + dateRange(item) + ")").join(", ") : "No approved team leave overlaps."}</dd></div>
        </>}
      </dl>
      {leave && Boolean(request.confirmedWorkHours) && (
        <p className="manager-warning">Confirmed work on a leave date will be flagged for Employee review.</p>
      )}
      {(request.unconfirmed || request.invalid) && <p className="manager-warning">Resolve invalid or unconfirmed entries before approval.</p>}
      {checks?.problems.map((problem) => <p className="manager-warning" key={problem}>{problem}</p>)}
      {reviewable ? (
        <form className="workspace-form" onSubmit={submit}>
          <label>Manager comment (optional)<textarea name="comment" rows="3" maxLength={300} /></label>
          <div className="workspace-actions">
            <button type="submit" value="Approved" disabled={saving || Boolean(checks?.problems.length || request.unconfirmed || request.invalid)}>Approve request</button>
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
  const tab = params.get("tab") === "timesheets" ? "timesheets" : "leave";
  const activeType = tab === "leave" ? "Leave" : "Timesheet";
  const selected = requests.find(({ id, type }) => id === params.get("request") && type === activeType);

  function selectTab(next) {
    setStatus("Needs review");
    setFeedback(null);
    setParams({ tab: next });
  }

  function openRequest(id) {
    setFeedback(null);
    setParams({ tab, request: id });
  }

  function closeRequest() {
    setParams({ tab });
    resultsHeading.current?.focus();
  }

  async function submitDecision(request, decision, comment) {
    if (!["Approved", "Rejected"].includes(decision) || typeof comment !== "string") return;
    if (saving) return;
    setSaving(true);
    const issue = await decide(request, decision, comment);
    setSaving(false);
    setFeedback({ error: Boolean(issue), text: issue || decision + " the " + request.type.toLowerCase() + " request." });
  }

  if (!team?.members.length) return <ManagerPage title="Approval Centre" description="Review team leave and submitted timesheets."><NoTeam /></ManagerPage>;

  const members = new Map(team.members.map((member) => [member.id, member]));
  const statuses = tab === "leave" ? ["Pending", "Approved", "Rejected", "Cancelled"] : ["Submitted", "Approved", "Rejected"];
  const filtered = requests.filter((request) => request.type === activeType &&
    (!employee || request.memberId === employee) &&
    (status === "All statuses" || (status === "Needs review" ? canReview(request) : request.status === status)));

  return (
    <ManagerPage title="Approval Centre" description={team.team + " · Review leave and submitted timesheets."}>
      {feedback && <p className={feedback.error ? "workspace-feedback error" : "workspace-feedback"} role={feedback.error ? "alert" : "status"}>{feedback.text}</p>}
      <section className="workspace-card workspace-section">
        <div className="manager-segments" role="group" aria-label="Approval categories">
          <button type="button" aria-pressed={tab === "leave"} onClick={() => selectTab("leave")}>Leave requests</button>
          <button type="button" aria-pressed={tab === "timesheets"} onClick={() => selectTab("timesheets")}>Timesheets</button>
        </div>
        <div className="workspace-section-heading">
          <h2 tabIndex={-1} ref={resultsHeading}>{tab === "leave" ? "Team leave requests" : "Submitted timesheets"}</h2>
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
          <div className="workspace-table-region" role="region" aria-label="Team requests" tabIndex={0}>
            <table className="workspace-table manager-approval-table">
              <thead><tr><th scope="col">Employee</th><th scope="col">{tab === "leave" ? "Leave type" : "Confirmed hours"}</th><th scope="col">Dates</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead>
              <tbody>{filtered.map((request) => (
                <tr key={request.id}>
                  <th scope="row">{members.get(request.memberId).name}</th>
                  <td>{request.type === "Leave" ? request.category + " · " + leaveDays(request) : hours(request.hours)}</td>
                  <td>{dateRange(request)}</td>
                  <td><Status>{request.status}</Status></td>
                  <td><button className="workspace-button-secondary" type="button"
                    aria-label={(canReview(request) ? "Review " : "View ") + request.type.toLowerCase() + " for " + members.get(request.memberId).name}
                    onClick={() => openRequest(request.id)}>{canReview(request) ? "Review" : "View"}</button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="workspace-empty">No requests match these filters.</p>}
      </section>
      {selected && <RequestDetails key={selected.id} request={selected} member={members.get(selected.memberId)}
        team={team} requests={requests} saving={saving} onDecide={submitDecision} onClose={closeRequest} />}
    </ManagerPage>
  );
}
