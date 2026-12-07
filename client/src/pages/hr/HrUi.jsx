import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../api.js";
import "./hr.css";

export function useHrData(path) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  // Keep filter options available during reloads. Result tables use only data for the current request.
  const lastData = useRef(null);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    if (!path) return;
    let current = true;
    api(path).then(
      (data) => {
        if (current) {
          lastData.current = data;
          setResult({ path, revision, data, error: "" });
        }
      },
      (error) => { if (current) setResult({ path, revision, data: null, error: error.message }); },
    );
    return () => { current = false; };
  }, [path, revision]);

  const match = Boolean(result && result.path === path && result.revision === revision);
  return { data: match ? result.data : null, lastData: lastData.current, error: match ? result.error : "", loading: Boolean(path) && !match, refresh };
}

export function HrPage({ title, description, children }) {
  return (
    <main className="workspace-page hr-workspace">
      <header className="workspace-page-heading">
        <h1>{title}</h1><p className="workspace-intro">{description}</p>
      </header>
      {children}
    </main>
  );
}

export function HrResult({ result, children }) {
  if (result.loading) return <p className="workspace-muted" role="status">Loading HR records…</p>;
  if (result.error) return <p className="workspace-feedback error" role="alert">{result.error}</p>;
  return result.data ? children(result.data) : null;
}

export function HrTable({ label, headings, children }) {
  return (
    <div className="workspace-table-region" role="region" aria-label={label} tabIndex={0}>
      <table className="workspace-table hr-table">
        <thead><tr>{headings.map((heading) => <th key={heading} scope="col">{heading}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function Field({ name, label, options, type = "text", value = "", ...attrs }) {
  return (
    <label>{label}
      {options ? (
        <select name={name} defaultValue={String(value)} {...attrs}>
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      ) : type === "textarea" ? (
        <textarea name={name} rows={3} defaultValue={value} {...attrs} />
      ) : <input name={name} type={type} defaultValue={value} {...attrs} />}
    </label>
  );
}

export function HrEditDialog({ title, fields, onSave, onClose }) {
  const dialog = useRef(null);
  const confirm = useRef(null);
  const review = useRef(null);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => { if (element.open) element.close(); };
  }, []);

  useEffect(() => {
    if (draft) confirm.current?.focus();
  }, [draft]);

  function reviewChange(event) {
    event.preventDefault();
    setError("");
    // Capture the values before disabling the fields. Confirm sends this snapshot to the API.
    setDraft(Object.fromEntries(new FormData(event.currentTarget)));
  }

  async function save() {
    setBusy(true);
    setError("");
    try {
      await onSave(draft);
    } catch (issue) {
      setError(issue.message);
      setBusy(false);
    }
  }

  function edit() {
    setDraft(null);
    setError("");
    requestAnimationFrame(() => review.current?.focus());
  }

  return (
    <dialog className="hr-dialog" ref={dialog} aria-labelledby="hr-dialog-title" onCancel={(event) => {
      event.preventDefault();
      if (!busy) onClose();
    }}>
      <h2 id="hr-dialog-title">{title}</h2>
      <form onSubmit={reviewChange}>
        <fieldset disabled={Boolean(draft)}>
          <legend className="workspace-sr-only">Administrative change details</legend>
          {fields.map((field) => <Field key={field.name} {...field} />)}
        </fieldset>
        {draft ? (
          <div className="hr-confirmation">
            <strong>Confirm this change</strong>
            <p>Saving updates the database and records your account in the audit log.</p>
            {error && <p className="error" role="alert">{error}</p>}
            <div className="workspace-actions">
              <button ref={confirm} type="button" onClick={save} disabled={busy}>{busy ? "Saving…" : "Confirm and save"}</button>
              <button className="workspace-button-secondary" type="button" onClick={edit} disabled={busy}>Back to edit</button>
            </div>
          </div>
        ) : <div className="workspace-actions">
          <button type="submit" ref={review}>Review change</button>
          <button className="workspace-button-secondary" type="button" onClick={onClose}>Cancel</button>
        </div>}
      </form>
    </dialog>
  );
}

export const calendarYear = () => new Date().getUTCFullYear();
export const amount = (value) => new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value);
