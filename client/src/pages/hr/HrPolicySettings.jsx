import { useState } from "react";
import { api } from "../../api.js";
import { HrEditDialog, HrPage, HrResult, HrTable, amount, useHrData } from "./HrUi.jsx";

const settings = {
  policies: {
    title: "Leave Policies", label: "leave policy", description: "Maintain leave types, entitlements, notice periods and limits.",
    headings: ["Leave type", "Annual entitlement", "Notice days", "Maximum consecutive days", "Action"],
    fields: (row) => [
      { name: "name", label: "Leave type name", value: row.name, maxLength: 50, required: true },
      { name: "annualDays", label: "Annual entitlement (days)", type: "number", value: row.annualDays ?? 0, min: 0, max: 366, step: 0.1, required: true },
      { name: "noticeDays", label: "Notice days", type: "number", value: row.noticeDays ?? 0, min: 0, max: 366, required: true },
      { name: "maxConsecutive", label: "Maximum consecutive days (optional)", type: "number", value: row.maxConsecutive ?? "", min: 1, max: 366 },
    ],
    toBody: (form) => ({ name: form.name, annualDays: Number(form.annualDays), noticeDays: Number(form.noticeDays),
      maxConsecutive: form.maxConsecutive === "" ? null : Number(form.maxConsecutive) }),
    cells: (row) => <><td>{amount(row.annualDays)} days</td><td>{row.noticeDays}</td><td>{row.maxConsecutive ?? "No limit"}</td></>,
  },
  holidays: {
    title: "Public Holidays", label: "public holiday", description: "Maintain the company holiday calendar.",
    headings: ["Holiday", "Date", "Action"],
    fields: (row) => [
      { name: "name", label: "Holiday name", value: row.name, maxLength: 100, required: true },
      { name: "date", label: "Holiday date", type: "date", value: row.date, min: "1900-01-01", required: true },
    ],
    toBody: (form) => ({ name: form.name, date: form.date }),
    cells: (row) => <td>{row.date}</td>,
  },
};

export default function HrPolicySettings({ kind }) {
  const config = settings[kind];
  const path = "/api/hr/" + kind;
  const result = useHrData(path);
  const [editing, setEditing] = useState(null);
  const [feedback, setFeedback] = useState("");

  async function save(values) {
    const method = editing.id ? "PUT" : "POST";
    await api(path + (editing.id ? "/" + editing.id : ""), { method, body: config.toBody(values) });
    setEditing(null);
    setFeedback("Saved " + config.label + " and recorded the change in Audit Logs.");
    result.refresh();
  }

  return (
    <HrPage title={config.title} description={config.description}>
      {kind === "policies" && <p className="workspace-demo-note"><strong>Eligibility</strong> Assign a balance for an employee, policy and year to record eligibility. Policy changes do not overwrite existing entitlements.</p>}
      {feedback && <p className="workspace-feedback" role="status">{feedback}</p>}
      <section className="workspace-card workspace-section">
        <div className="workspace-section-heading">
          <h2>{config.title}</h2><button type="button" disabled={!result.data} onClick={() => setEditing({})}>Add {config.label}</button>
        </div>
        <HrResult result={result}>{(data) => data[kind].length ? (
          <HrTable label={config.title} headings={config.headings}>
            {data[kind].map((row) => <tr key={row.id}><th scope="row">{row.name}</th>{config.cells(row)}
              <td><button className="workspace-button-secondary" type="button" aria-label={"Edit " + row.name} onClick={() => setEditing(row)}>Edit</button></td></tr>)}
          </HrTable>
        ) : <p className="workspace-empty">No records yet.</p>}</HrResult>
      </section>
      {editing && <HrEditDialog title={(editing.id ? "Edit " : "Add ") + config.label} fields={config.fields(editing)}
        onSave={save} onClose={() => setEditing(null)} />}
    </HrPage>
  );
}
