import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import EmployeePage, { Status } from "./EmployeePage.jsx";
import { useEmployee } from "./employeeDemo.jsx";
import { addDays, dateKey, formatDate, fromDateKey, startOfWeek } from "./employeeDates.js";

function TimesheetEditor({ week, sheet, today, submitWeek }) {
  const [draft, setDraft] = useState({});
  const [feedback, setFeedback] = useState(null);
  const [saving, setSaving] = useState(false);
  const status = sheet?.status ?? "Draft";
  const locked = status === "Submitted" || status === "Approved";
  // Keep unsaved changes separate so a background refresh fills untouched days without replacing edits.
  const hours = week.map(day => locked ? day.hours : draft[day.date] ?? day.hours);
  const total = Number(hours.reduce((sum, value) => sum + Number(value), 0).toFixed(1));

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    const error = await submitWeek(hours.map(Number));
    setSaving(false);
    setFeedback({ error, text: error || "Timesheet submitted for Manager review." });
    if (!error) setDraft({});
  }

  return (
    <section className="workspace-card workspace-section">
      <div className="workspace-section-heading">
        <div><h2>Working hours</h2><p className="workspace-muted">{formatDate(week[0].date)} – {formatDate(week.at(-1).date)}</p></div>
        <Status>{status}</Status>
      </div>
      {sheet?.comment && status !== "Submitted" && <p className="workspace-muted">Manager comment: {sheet.comment}</p>}
      {feedback && <p className={feedback.error ? "workspace-feedback error" : "workspace-feedback"}
        role={feedback.error ? "alert" : "status"}>{feedback.text}</p>}
      <form onSubmit={submit}>
        <div className="workspace-table-region" role="region" aria-label="Weekly timesheet" tabIndex={0}>
          <table className="workspace-table">
            <thead><tr><th scope="col">Day</th><th scope="col">Date</th><th scope="col">Hours</th></tr></thead>
            <tbody>{week.map(({ date, day }, index) => <tr key={date}>
              <th scope="row">{day}</th><td>{formatDate(date)}</td>
              <td><input className="workspace-hours-input" type="number" min="0" max="24" step="0.1"
                aria-label={day + " hours"} value={hours[index]} disabled={locked || saving || date > today}
                onChange={event => setDraft(current => ({ ...current, [date]: event.target.value }))} /></td>
            </tr>)}</tbody>
            <tfoot><tr><th scope="row" colSpan={2}>Weekly total</th><td>{total} h</td></tr></tfoot>
          </table>
        </div>
        <div className="workspace-form-actions">
          <button type="submit" disabled={locked || saving}>{saving ? "Submitting…" : locked ? status : status === "Rejected" ? "Resubmit timesheet" : "Submit timesheet"}</button>
        </div>
      </form>
    </section>
  );
}

export default function EmployeeTimesheets() {
  const { data, week, setSelectedWeek, visibleSuggestions, approvedLeaveEntries, dismissSuggestion, submitWeek } = useEmployee();
  const { hash } = useLocation();
  const suggestionsHeading = useRef(null);
  const [suggestionFeedback, setSuggestionFeedback] = useState("");

  useEffect(() => {
    if (hash === "#suggestions" && data) suggestionsHeading.current?.focus();
  }, [hash, Boolean(data)]);

  const todayWeek = data && dateKey(startOfWeek(fromDateKey(data.today)));

  function moveWeek(days) {
    setSelectedWeek(dateKey(addDays(fromDateKey(data.week), days)));
  }

  function review(suggestion, accept) {
    dismissSuggestion(suggestion.id);
    setSuggestionFeedback(accept ? "Sample confirmed. Recorded working hours are unchanged." : "Sample dismissed.");
  }

  return (
    <EmployeePage title="My Timesheets" description="Record working hours and submit them for Manager review.">
      {data && <>
        <div className="workspace-actions" aria-label="Timesheet week">
          <button className="workspace-button-secondary" type="button" onClick={() => moveWeek(-7)}>Previous week</button>
          <button className="workspace-button-secondary" type="button" disabled={data.week === todayWeek} onClick={() => setSelectedWeek("")}>This week</button>
          <button className="workspace-button-secondary" type="button" disabled={data.week >= todayWeek} onClick={() => moveWeek(7)}>Next week</button>
        </div>
        <TimesheetEditor key={data.week} week={week} sheet={data.sheet} today={data.today} submitWeek={submitWeek} />
        {approvedLeaveEntries.length > 0 && <section className="workspace-card workspace-section">
          <h2>Approved leave entries</h2>
          <p className="workspace-muted">Leave is recorded separately. Review flagged working hours with your Manager.</p>
          <ul className="workspace-list">
            {approvedLeaveEntries.map(({ id, date, hours, type, conflictHours }) => <li key={id}>
              <div><strong>{formatDate(date)} · {type}</strong><p className="workspace-muted">{hours} h of approved leave</p></div>
              {conflictHours > 0 && <div><Status>Pending review</Status><p className="workspace-muted">{conflictHours} h of confirmed work on this leave date.</p></div>}
            </li>)}
          </ul>
        </section>}
        <section className="workspace-card workspace-section" id="suggestions">
          <h2 ref={suggestionsHeading} tabIndex={-1}>Suggested entries</h2>
          <p className="workspace-demo-note"><strong>Demo data</strong> Calendar and Jira examples are separate from your submitted hours.</p>
          {suggestionFeedback && <p role="status" className="workspace-feedback">{suggestionFeedback}</p>}
          {visibleSuggestions.length ? <ul className="workspace-list">
            {visibleSuggestions.map(suggestion => <li key={suggestion.id}>
              <div><strong>{suggestion.title}</strong><p className="workspace-muted">{suggestion.source} · {week[suggestion.day].day} · {suggestion.hours} h</p></div>
              <div className="workspace-actions">
                <button type="button" onClick={() => review(suggestion, true)}>Confirm sample</button>
                <button className="workspace-button-secondary" type="button" onClick={() => review(suggestion, false)}>Dismiss</button>
              </div>
            </li>)}
          </ul> : <p className="workspace-empty">No visible sample suggestions.</p>}
        </section>
      </>}
    </EmployeePage>
  );
}
