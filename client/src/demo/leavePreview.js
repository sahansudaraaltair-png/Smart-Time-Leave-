import { addDays, dateKey, fromDateKey, startOfWeek } from "../pages/employee/employeeDates.js";

const sampleEmployees = new Map([
  ["Amal Wickrama", { key: "alpha-1", days: 2, offset: 0 }],
  ["Binara Gunawardena", { key: "alpha-2", days: 0.5, offset: 2 }],
  ["Farhan Ismail", { key: "beta-1", days: 2, offset: 0 }],
  ["Gayani Karunaratne", { key: "beta-2", days: 0.5, offset: 2 }],
]);
const decisions = new Set(["Approved", "Rejected", "Cancelled"]);

export function previewLeaveFor(name, today) {
  const sample = sampleEmployees.get(name);
  if (!sample) return null;
  const start = addDays(startOfWeek(today), 7 + sample.offset);
  const startKey = dateKey(start);
  return {
    id: "surge-preview-leave:" + sample.key + ":" + startKey,
    start: startKey,
    end: dateKey(addDays(start, Math.ceil(sample.days) - 1)),
    days: sample.days,
    category: "Annual leave",
    status: "Pending",
    sharedPreview: true,
    confirmedWorkHours: sample.offset === 0 ? 2 : 0,
  };
}

// This reads old sample decisions from the current tab. Live Manager approvals persist in SQL Server.
export function readLeavePreview(request) {
  if (!request.sharedPreview) return request;
  try {
    const stored = JSON.parse(sessionStorage.getItem(request.id));
    if (decisions.has(stored?.status)) return { ...request, status: stored.status };
  } catch {
    // The preview can still open when browser storage is unavailable.
  }
  return request;
}

export function saveLeavePreview(request, status) {
  if (!request.sharedPreview || !decisions.has(status)) return false;
  try {
    if (readLeavePreview(request).status !== "Pending") return false;
    sessionStorage.setItem(request.id, JSON.stringify({ status }));
    return true;
  } catch {
    return false;
  }
}

export function previewLeaveEntries(requests) {
  return requests.filter(({ sharedPreview, status }) => sharedPreview && status === "Approved").flatMap((request) =>
    Array.from({ length: Math.ceil(request.days) }, (_, index) => ({
      date: dateKey(addDays(fromDateKey(request.start), index)),
      hours: request.days === 0.5 ? 4 : 8,
      conflictHours: index === 0 ? request.confirmedWorkHours : 0,
      type: request.category ?? request.type,
    })));
}
