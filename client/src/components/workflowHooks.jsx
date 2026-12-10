import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api.js";

export function useWorkflowRecords(path) {
  const [result, setResult] = useState({ path: "", data: null, error: "" });
  // Ignore stale responses when filters change or refreshes finish out of order.
  const sequence = useRef(0);
  const refresh = useCallback(async () => {
    const request = ++sequence.current;
    try {
      const data = await api(path);
      if (request === sequence.current) setResult({ path, data, error: "" });
    } catch (error) {
      if (request === sequence.current) {
        setResult(current => ({ path, data: current.path === path ? current.data : null, error: error.message }));
      }
    }
  }, [path]);

  useEffect(() => {
    refresh();
    // Refresh when the user returns so a decision made in another tab becomes visible.
    const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      sequence.current += 1;
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const current = result.path === path;
  return { data: current ? result.data : null, error: current ? result.error : "", loading: !current, refresh };
}

export function WorkflowFeedback({ loading, error, refresh }) {
  if (loading) return <p className="workspace-muted" role="status">Loading workspace records…</p>;
  if (error) return <div className="workspace-card workspace-section">
    <p className="error" role="alert">{error}</p>
    <button type="button" className="workspace-button-secondary" onClick={refresh}>Try again</button>
  </div>;
  return null;
}
