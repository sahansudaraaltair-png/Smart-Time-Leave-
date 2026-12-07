import { createContext, useContext, useEffect, useState } from "react";
import { api } from "../../api.js";

const Payroll = createContext(null);
export const currentMonth = () => new Date().toISOString().slice(0, 7);

export function PayrollProvider({ children }) {
  const [period, setPeriod] = useState(currentMonth);
  const [response, setResponse] = useState(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let current = true;
    api("/api/payroll/records?" + new URLSearchParams({ period })).then(
      (data) => { if (current) setResponse({ period, data, revision }); },
      (error) => { if (current) setResponse({ period, error: error.message, revision }); },
    );
    return () => { current = false; };
  }, [period, revision]);

  // Prevent a previous period's records from appearing under the newly selected period or export preview.
  const ready = response?.period === period && response?.revision === revision;
  return (
    <Payroll.Provider value={{
      period, setPeriod,
      data: ready ? response.data : null,
      error: ready ? response.error : "",
      loading: !ready,
      refresh: () => setRevision((current) => current + 1),
    }}>{children}</Payroll.Provider>
  );
}

export function usePayroll() {
  return useContext(Payroll);
}
