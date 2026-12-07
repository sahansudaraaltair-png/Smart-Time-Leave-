import { HrPage, HrResult, HrTable, useHrData } from "./HrUi.jsx";

const timestampFormat = new Intl.DateTimeFormat(undefined, {
  timeZone: "UTC", dateStyle: "medium", timeStyle: "medium",
});

export default function HrAudit() {
  const result = useHrData("/api/hr/audit");

  return (
    <HrPage title="Audit Logs" description="Review the 100 latest policy, holiday and balance changes. Timestamps use UTC.">
      <section className="workspace-card workspace-section">
        <h2>Administrative activity</h2>
        <HrResult result={result}>{({ entries }) => entries.length ? (
          <HrTable label="Administrative audit logs" headings={["Action", "Actor", "Affected record", "Details", "Timestamp (UTC)"]}>
            {entries.map((entry) => <tr key={entry.id}>
              <th scope="row">{entry.action.replace(/([a-z])([A-Z])/g, "$1 $2")}</th>
              <td>{entry.actor || "Unknown actor"}{entry.actorId != null && <span className="hr-secondary-text">Account #{entry.actorId}</span>}</td>
              <td>{entry.entity} #{entry.entityId}</td><td>{entry.detail || "—"}</td>
              <td><time dateTime={entry.timestamp}>{timestampFormat.format(new Date(entry.timestamp))}</time></td>
            </tr>)}
          </HrTable>
        ) : <p className="workspace-empty">No HR changes have been recorded yet.</p>}</HrResult>
      </section>
    </HrPage>
  );
}
