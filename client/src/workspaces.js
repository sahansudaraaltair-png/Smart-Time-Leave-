const overview = { label: "Overview", to: "/", icon: "overview" };

export const employeePages = [
  { label: "My Timesheets", to: "/timesheets", icon: "clock" },
  { label: "Request Leave", to: "/leave/request", icon: "add" },
  { label: "Leave History", to: "/leave/history", icon: "history" },
  { label: "My Calendar", to: "/calendar", icon: "calendar" },
  { label: "Privacy & Sources", to: "/privacy", icon: "shield" },
];

const managerPages = [
  { label: "Approval Centre", to: "/manager/approvals", icon: "shield" },
  { label: "Team Calendar", to: "/manager/calendar", icon: "calendar" },
  { label: "Team Capacity", to: "/manager/capacity", icon: "user" },
  { label: "Team Reports", to: "/manager/reports", icon: "chart" },
];
const projectManagerPages = [
  { label: "Projects", to: "/project-manager/projects", icon: "overview" },
  { label: "Planned vs Actual", to: "/project-manager/effort", icon: "chart" },
  { label: "Team Availability", to: "/project-manager/availability", icon: "user" },
  { label: "Project Reports", to: "/project-manager/reports", icon: "history" },
];
const hrPages = [
  { label: "Employee Records", to: "/hr/employees", icon: "user" },
  { label: "Leave Policies", to: "/hr/policies", icon: "overview" },
  { label: "Leave Balances", to: "/hr/balances", icon: "clock" },
  { label: "Public Holidays", to: "/hr/holidays", icon: "calendar" },
  { label: "Audit Logs", to: "/hr/audit", icon: "shield" },
  { label: "HR Reports", to: "/hr/reports", icon: "chart" },
];
const payrollPages = [
  { label: "Approved Timesheets", to: "/payroll/timesheets", icon: "clock" },
  { label: "Approved Leave", to: "/payroll/leave", icon: "calendar" },
  { label: "Pay Periods", to: "/payroll/periods", icon: "history" },
  { label: "Export Records", to: "/payroll/exports", icon: "chart" },
];
const leadershipPages = [
  { label: "Utilisation", to: "/leadership/utilisation", icon: "chart" },
  { label: "Capacity Overview", to: "/leadership/capacity", icon: "clock" },
  { label: "Executive Reports", to: "/leadership/reports", icon: "history" },
];
const hrArea = { label: "HR area", to: "/hr", icon: "shield" };

// Add new navigation entries here and their route guards in App.jsx. Breadcrumb labels come from the same page lists.
export const workspaces = {
  Employee: { name: "Employee", pages: [overview, ...employeePages] },
  Manager: { name: "Manager", pages: [overview, ...managerPages] },
  ProjectManager: { name: "Project Manager", pages: [overview, ...projectManagerPages] },
  HR: { name: "HR", pages: [overview, ...hrPages] },
  Payroll: { name: "Payroll", pages: [overview, ...payrollPages] },
  Leadership: { name: "Leadership", pages: [overview, ...leadershipPages] },
};

export const defaultWorkspace = { name: "Work", pages: [overview] };
export const workspacePageNames = Object.fromEntries(
  [overview, ...employeePages, ...managerPages, ...projectManagerPages, ...hrPages, ...payrollPages, ...leadershipPages, hrArea].map(({ to, label }) => [to, label]),
);
