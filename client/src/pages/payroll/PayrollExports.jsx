import { useState } from "react";
import { api } from "../../api.js";
import { EmployeeCell, PayrollPage, PayrollResult, PayrollTable, PayrollWarnings, WarningTable, hours } from "./PayrollUi.jsx";
import { usePayroll } from "./PayrollProvider.jsx";

function downloadCsv(period, csv) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "surge-payroll-" + period + ".csv";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function PayrollExports() {
  const { period } = usePayroll();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  async function download() {
    setBusy(true);
    setFeedback(null);
    try {
      const csv = await api("/api/payroll/export?" + new URLSearchParams({ period }), { responseType: "text" });
      downloadCsv(period, csv);
      setFeedback({ period, message: "Approved payroll CSV downloaded.", error: false });
    } catch (error) {
      setFeedback({ period, message: error.message, error: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <PayrollPage title="Export Records" description="Preview the exact record types and hours eligible for the selected period.">
      <PayrollResult>{({ period: selected, exportRows, warnings }) => (
        <>
          <PayrollWarnings warnings={warnings} />
          {feedback?.period === period && <p role={feedback.error ? "alert" : "status"} className={feedback.error ? "workspace-feedback error" : "workspace-feedback"}>{feedback.message}</p>}
          <section className="workspace-card workspace-section">
            <div className="workspace-section-heading">
              <div><h2>CSV preview</h2><p className="workspace-muted">{selected.from} – {selected.to} · {exportRows.length} {exportRows.length === 1 ? "row" : "rows"}</p></div>
              <button type="button" disabled={busy || !exportRows.length} onClick={download}>{busy ? "Preparing CSV…" : "Download approved CSV"}</button>
            </div>
            <p className="workspace-muted">The server recalculates each download. Leave is split by eligible dates within the period. Approved holiday work is included in working hours.</p>
            {exportRows.length ? <PayrollTable label="CSV preview" headings={["Employee", "Type", "Record ID", "From", "To", "Working hours", "Leave hours", "Leave type"]}>
              {exportRows.map((row) => <tr key={row.id}><EmployeeCell {...row} /><td>{row.kind}</td><td>{row.id}</td>
                <td>{row.from}</td><td>{row.to}</td><td>{row.workingHours === "" ? "—" : hours(row.workingHours)}</td>
                <td>{row.leaveHours === "" ? "—" : hours(row.leaveHours)}</td><td>{row.policy || "—"}</td></tr>)}
            </PayrollTable> : <p className="workspace-empty">Nothing eligible to export for this period.</p>}
          </section>
          {warnings.length > 0 && <section className="workspace-card workspace-section">
            <h2>Excluded records and held hours</h2><WarningTable rows={warnings} />
          </section>}
        </>
      )}</PayrollResult>
    </PayrollPage>
  );
}
