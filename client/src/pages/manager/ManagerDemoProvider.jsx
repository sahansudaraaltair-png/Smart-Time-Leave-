import { createContext, useContext } from "react";
import { api } from "../../api.js";
import { useWorkflowRecords } from "../../components/workflowHooks.jsx";
import { getManagerMetrics } from "./managerDemo.js";

const Manager = createContext(null);

// The roster, requests and decisions use the live Manager API. This file kept its original demo filename.
export function ManagerProvider({ children }) {
  const records = useWorkflowRecords("/api/manager/workspace");
  const { data: team, refresh } = records;
  const requests = team?.requests ?? [];
  const metrics = team ? getManagerMetrics(team, requests) : null;

  async function decide(request, status, comment) {
    const kind = request.type === "Leave" ? "leave" : "timesheets";
    try {
      await api("/api/manager/" + kind + "/" + request.recordId + "/decision", { method: "PATCH", body: { status, comment } });
    } catch (error) {
      await refresh();
      return error.message;
    }
    await refresh();
    // The refreshed data drives the queue, calendar and capacity together.
    return "";
  }

  return <Manager.Provider value={{ ...records, team, requests, metrics, decide }}>{children}</Manager.Provider>;
}

export function useManager() {
  return useContext(Manager);
}
