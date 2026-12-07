import { createContext, useContext, useState } from "react";
import { api } from "../../api.js";
import { useWorkflowRecords } from "../../components/workflowHooks.jsx";
import { addDays, dateKey, formatDate, fromDateKey } from "./employeeDates.js";

const Employee = createContext(null);

// The provider loads live workflow data. Calendar and Jira suggestions and their settings are simulated.
const sampleSuggestions = [
  { id: "calendar-1", source: "Calendar", title: "Sprint planning", day: 0, hours: 1 },
  { id: "jira-1", source: "Jira", title: "Review timesheet flow", day: 1, hours: 1.5 },
  { id: "calendar-2", source: "Calendar", title: "Design handover", day: 2, hours: 1 },
  { id: "jira-2", source: "Jira", title: "Update acceptance checks", day: 3, hours: 1 },
  { id: "calendar-3", source: "Calendar", title: "Weekly team review", day: 4, hours: 0.5 },
];

export function EmployeeProvider({ children }) {
  const [selectedWeek, setSelectedWeek] = useState("");
  const [suggestions, setSuggestions] = useState(sampleSuggestions);
  const [sources, setSources] = useState({ Calendar: true, Jira: true });
  const records = useWorkflowRecords("/api/employee/workspace" + (selectedWeek ? "?week=" + selectedWeek : ""));
  const { data, refresh } = records;
  const sheet = data?.sheet;
  const week = data?.week ? Array.from({ length: 7 }, (_, index) => {
    const date = dateKey(addDays(fromDateKey(data.week), index));
    const entry = sheet?.entries.find(item => item.date === date);
    return { date, day: formatDate(date, { weekday: "short" }), hours: entry?.hours ?? 0 };
  }) : [];
  const requests = data?.requests ?? [];
  // Show approved leave beside working hours while keeping it out of the submitted work total.
  const approvedLeaveEntries = requests.filter(({ status }) => status === "Approved")
    .flatMap(request => request.dates.map(entry => ({ ...entry, id: request.id + entry.date, type: request.category })));

  async function update(path, method, body) {
    try {
      await api(path, { method, body });
    } catch (error) {
      return error.message;
    }
    await refresh();
    return "";
  }

  return (
    <Employee.Provider value={{
      ...records, week, selectedWeek, setSelectedWeek, requests, sources, approvedLeaveEntries,
      visibleSuggestions: suggestions.filter(({ source }) => sources[source]),
      dismissSuggestion: id => setSuggestions(current => current.filter(item => item.id !== id)),
      toggleSource: source => setSources(current => ({ ...current, [source]: !current[source] })),
      submitWeek: hours => update("/api/employee/timesheets", "POST", { week: data.week, hours }),
      submitLeave: input => update("/api/employee/leave", "POST", input),
      cancelLeave: record => update("/api/employee/leave/" + record + "/cancel", "PATCH"),
    }}>
      {children}
    </Employee.Provider>
  );
}

export function useEmployee() {
  return useContext(Employee);
}
