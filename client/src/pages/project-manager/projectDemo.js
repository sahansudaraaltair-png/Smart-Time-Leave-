import { previewLeaveFor, readLeavePreview } from "../../demo/leavePreview.js";
import { addDays, dateKey, fromDateKey, startOfWeek } from "../employee/employeeDates.js";

const people = new Map([
  ["amal", { id: "amal", name: "Amal Wickrama", discipline: "Engineering" }],
  ["binara", { id: "binara", name: "Binara Gunawardena", discipline: "Design" }],
  ["chamari", { id: "chamari", name: "Chamari Herath", discipline: "Testing", sampleHalfDay: true }],
  ["farhan", { id: "farhan", name: "Farhan Ismail", discipline: "Engineering" }],
  ["gayani", { id: "gayani", name: "Gayani Karunaratne", discipline: "Design" }],
  ["harsha", { id: "harsha", name: "Harsha Mendis", discipline: "Testing", sampleHalfDay: true }],
]);

const portfolios = new Map([
  ["Ravi Kumar", [
    { id: "client-portal", name: "Client Portal", status: "Active", kind: "Billable",
      allocations: [{ person: "amal", hours: 5, adjustment: 1 }, { person: "binara", hours: 4, adjustment: 0.5 }] },
    { id: "internal-tools", name: "Internal Tools", status: "Active", kind: "Internal",
      allocations: [{ person: "amal", hours: 2, adjustment: -0.5 }, { person: "chamari", hours: 4, adjustment: -1 }] },
  ]],
  ["Sara Dias", [
    { id: "mobile-app", name: "Mobile App", status: "Active", kind: "Billable",
      allocations: [{ person: "farhan", hours: 6, adjustment: 1 }, { person: "gayani", hours: 4, adjustment: 0 }, { person: "harsha", hours: 4, adjustment: -0.5 }] },
  ]],
]);

const dayMs = 86400000;
const hourFormatter = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
export const hours = (value) => hourFormatter.format(value) + "h";
export const percent = (value) => value == null ? "—" : Math.round(value * 100) + "%";
export const varianceLabel = (value) => (value > 0 ? "+" : "") + hours(value);

export function buildProjectDemo(name, today = new Date()) {
  const projects = portfolios.get(name);
  if (!projects) return null;
  const monday = startOfWeek(today);
  const todayKey = dateKey(today);
  const committedThrough = dateKey(addDays(today, -1));
  const peopleInScope = [...new Set(projects.flatMap(({ allocations }) => allocations.map(({ person }) => person)))]
    .map((id) => people.get(id));
  const leave = peopleInScope.flatMap((person) => {
    const request = previewLeaveFor(person.name, today);
    const shared = request && readLeavePreview(request);
    if (shared?.status === "Approved") return [{ ...shared, person: person.id }];
    if (!person.sampleHalfDay) return [];
    const date = dateKey(addDays(monday, 8));
    return [{ person: person.id, start: date, end: date, days: 0.5, status: "Approved", category: "Sample half-day leave" }];
  });

  const effort = projects.flatMap((project) => project.allocations.flatMap(({ person, hours: planned, adjustment }) =>
    Array.from({ length: 15 }, (_, index) => {
      const weekOffset = Math.floor(index / 5) - 1;
      const date = dateKey(addDays(monday, weekOffset * 7 + index % 5));
      const actual = date <= committedThrough ? planned + (index % 5 === 4 ? 0 : adjustment) : 0;
      return { project: project.id, person, date, planned, actual };
    })));

  return {
    projects, people: peopleInScope, effort, leave, today: todayKey,
    effortRange: { from: dateKey(monday), to: dateKey(addDays(monday, 4)) },
    availabilityRange: { from: dateKey(addDays(monday, 7)), to: dateKey(addDays(monday, 11)) },
  };
}

function validDate(key) {
  return /^\d{4}-\d{2}-\d{2}$/.test(key) && dateKey(fromDateKey(key)) === key;
}

export function filterProjectData(demo, { project, from, to }) {
  if (!demo) return { error: "", projects: [], people: [], effort: [], leave: [] };
  if (!validDate(from) || !validDate(to) || from > to ||
    Math.round((fromDateKey(to) - fromDateKey(from)) / dayMs) > 61) {
    return { error: "Choose a valid date range of up to 62 days.", projects: [], people: [], effort: [], leave: [] };
  }

  const projects = project ? demo.projects.filter(({ id }) => id === project) : demo.projects;
  if (project && !projects.length) {
    return { error: "That project is unavailable in this workspace.", projects: [], people: [], effort: [], leave: [] };
  }

  const projectIds = new Set(projects.map(({ id }) => id));
  // A person can appear on several projects. Count them once in the resource capacity total.
  const personIds = new Set(projects.flatMap(({ allocations }) => allocations.map(({ person }) => person)));
  const effort = demo.effort.filter((entry) => projectIds.has(entry.project) && from <= entry.date && entry.date <= to);
  const leave = demo.leave.filter((item) => personIds.has(item.person) && item.start <= to && from <= item.end);
  return { error: "", projects, people: demo.people.filter(({ id }) => personIds.has(id)), effort, leave };
}

export function effortTotals(effort) {
  const planned = effort.reduce((sum, entry) => sum + entry.planned, 0);
  const actual = effort.reduce((sum, entry) => sum + entry.actual, 0);
  return { planned, actual, variance: actual - planned };
}

export function projectEffort(model) {
  return model.projects.map((project) => ({
    ...project, ...effortTotals(model.effort.filter((entry) => entry.project === project.id)),
  }));
}

export function employeeEffort(model) {
  const names = new Map(model.people.map(({ id, name }) => [id, name]));
  return model.projects.flatMap((project) => project.allocations.flatMap(({ person }) => {
    const lines = model.effort.filter((entry) => entry.project === project.id && entry.person === person);
    return lines.length ? [{ projectId: project.id, project: project.name, person: names.get(person), ...effortTotals(lines) }] : [];
  }));
}

export function capacityByDiscipline(model, from, to) {
  if (!model.people.length) return [];
  const first = fromDateKey(from);
  const last = fromDateKey(to);
  const workdays = [];
  for (let date = first; date <= last; date = addDays(date, 1)) {
    if (date.getDay() > 0 && date.getDay() < 6) workdays.push(dateKey(date));
  }

  const capacity = new Map();
  for (const person of model.people) {
    const days = workdays.map((date) => model.leave.filter((item) => item.person === person.id && item.start <= date && date <= item.end));
    const unavailable = days.reduce((sum, items) =>
      sum + Math.min(8, items.reduce((total, item) => total + (item.days === 0.5 ? 4 : 8), 0)), 0);
    const current = capacity.get(person.discipline) ?? { discipline: person.discipline, scheduled: 0, available: 0, people: 0 };
    current.scheduled += workdays.length * 8;
    current.available += workdays.length * 8 - unavailable;
    current.people += 1;
    capacity.set(person.discipline, current);
  }
  return [...capacity.values()];
}

function csvCell(value) {
  const text = String(value);
  const safeText = typeof value === "string" && /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
  return '"' + safeText.replaceAll('"', '""') + '"';
}

export function reportCsv(rows, { from, to }) {
  return [
    ["Project", "Employee", "From", "To", "Planned hours", "Confirmed actual hours", "Variance hours"],
    ...rows.map(({ project, person, planned, actual, variance }) => [project, person, from, to, planned, actual, variance]),
  ].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
