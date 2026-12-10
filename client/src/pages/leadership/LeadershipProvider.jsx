import { createContext, useContext, useEffect, useState } from "react";
import { api } from "../../api.js";

const Leadership = createContext(null);

function initialFilters() {
  const now = new Date();
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const prior = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  return { month: prior.toISOString().slice(0, 7), department: "", current: month.toISOString().slice(0, 7) };
}

export function LeadershipProvider({ children }) {
  const [filters, setFilters] = useState(initialFilters);
  const [result, setResult] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [revision, setRevision] = useState(0);
  const values = Object.entries({ month: filters.month, department: filters.department }).filter(([, value]) => value);
  const query = new URLSearchParams(values).toString();

  useEffect(() => {
    let active = true;
    api("/api/leadership/analytics?" + query).then(
      (data) => {
        if (!active) return;
        setDepartments(data.departments);
        setResult({ query, revision, data });
      },
      (error) => { if (active) setResult({ query, revision, error: error.message }); },
    );
    return () => { active = false; };
  }, [query, revision]);

  const ready = result?.query === query && result?.revision === revision;
  return (
    <Leadership.Provider value={{
      filters, departments, setFilters,
      data: ready ? result.data : null,
      error: ready ? result.error : "",
      loading: !ready,
      refresh: () => setRevision((value) => value + 1),
    }}>{children}</Leadership.Provider>
  );
}

export function useLeadership() {
  return useContext(Leadership);
}
