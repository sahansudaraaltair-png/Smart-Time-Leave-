import { Link, Navigate, Outlet, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./ProtectedRoute.jsx";
import WorkspaceLayout from "./components/WorkspaceLayout.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import HrArea from "./pages/HrArea.jsx";
import HrEmployeeRecords from "./pages/hr/HrEmployeeRecords.jsx";
import HrPolicySettings from "./pages/hr/HrPolicySettings.jsx";
import HrBalances from "./pages/hr/HrBalances.jsx";
import HrAudit from "./pages/hr/HrAudit.jsx";
import HrReports from "./pages/hr/HrReports.jsx";
import { ApprovedLeave, ApprovedTimesheets } from "./pages/payroll/PayrollRecordPages.jsx";
import PayPeriods from "./pages/payroll/PayPeriods.jsx";
import PayrollExports from "./pages/payroll/PayrollExports.jsx";
import { CapacityOverview, ExecutiveReports, Utilisation } from "./pages/leadership/LeadershipPages.jsx";
import Login from "./pages/Login.jsx";
import EmployeeTimesheets from "./pages/employee/EmployeeTimesheets.jsx";
import { LeaveHistory, RequestLeave } from "./pages/employee/EmployeeLeave.jsx";
import EmployeeCalendar from "./pages/employee/EmployeeCalendar.jsx";
import EmployeeSources from "./pages/employee/EmployeeSources.jsx";
import ManagerApprovals from "./pages/manager/ManagerApprovals.jsx";
import ManagerCalendar from "./pages/manager/ManagerCalendar.jsx";
import ManagerCapacity from "./pages/manager/ManagerCapacity.jsx";
import ManagerReports from "./pages/manager/ManagerReports.jsx";
import ProjectList from "./pages/project-manager/ProjectList.jsx";
import PlannedVsActual from "./pages/project-manager/ProjectEffortTable.jsx";
import ProjectAvailability from "./pages/project-manager/ProjectAvailability.jsx";
import ProjectReports from "./pages/project-manager/ProjectReports.jsx";

function EmployeePage({ children }) {
  return <ProtectedRoute roles={["Employee"]}>{children}</ProtectedRoute>;
}

function NotFound() {
  return (
    <main className="workspace-page">
      <h1>Page not found</h1>
      <p>This address does not match a Surge workspace page.</p>
      <Link to="/">Return to overview</Link>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<ProtectedRoute><WorkspaceLayout /></ProtectedRoute>}>
        {/* Every role shares the shell. Dashboard picks the overview for the signed-in user. */}
        <Route index element={<Dashboard />} />
        <Route path="timesheets" element={<EmployeePage><EmployeeTimesheets /></EmployeePage>} />
        <Route path="leave/request" element={<EmployeePage><RequestLeave /></EmployeePage>} />
        <Route path="leave/history" element={<EmployeePage><LeaveHistory /></EmployeePage>} />
        <Route path="calendar" element={<EmployeePage><EmployeeCalendar /></EmployeePage>} />
        <Route path="privacy" element={<EmployeePage><EmployeeSources /></EmployeePage>} />
        <Route path="manager" element={<ProtectedRoute roles={["Manager"]}><Outlet /></ProtectedRoute>}>
          <Route index element={<Navigate to="/" replace />} />
          <Route path="approvals" element={<ManagerApprovals />} />
          <Route path="calendar" element={<ManagerCalendar />} />
          <Route path="capacity" element={<ManagerCapacity />} />
          <Route path="reports" element={<ManagerReports />} />
        </Route>
        <Route path="project-manager" element={<ProtectedRoute roles={["ProjectManager"]}><Outlet /></ProtectedRoute>}>
          <Route index element={<Navigate to="/" replace />} />
          <Route path="projects" element={<ProjectList />} />
          <Route path="effort" element={<PlannedVsActual />} />
          <Route path="availability" element={<ProjectAvailability />} />
          <Route path="reports" element={<ProjectReports />} />
        </Route>
        <Route path="hr" element={<ProtectedRoute roles={["HR"]}><Outlet /></ProtectedRoute>}>
          <Route index element={<HrArea />} />
          <Route path="employees" element={<HrEmployeeRecords />} />
          <Route path="policies" element={<HrPolicySettings key="policies" kind="policies" />} />
          <Route path="balances" element={<HrBalances />} />
          <Route path="holidays" element={<HrPolicySettings key="holidays" kind="holidays" />} />
          <Route path="audit" element={<HrAudit />} />
          <Route path="reports" element={<HrReports />} />
        </Route>
        <Route path="payroll" element={<ProtectedRoute roles={["Payroll"]}><Outlet /></ProtectedRoute>}>
          <Route index element={<Navigate to="/" replace />} />
          <Route path="timesheets" element={<ApprovedTimesheets />} />
          <Route path="leave" element={<ApprovedLeave />} />
          <Route path="periods" element={<PayPeriods />} />
          <Route path="exports" element={<PayrollExports />} />
        </Route>
        <Route path="leadership" element={<ProtectedRoute roles={["Leadership"]}><Outlet /></ProtectedRoute>}>
          <Route index element={<Navigate to="/" replace />} />
          <Route path="utilisation" element={<Utilisation />} />
          <Route path="capacity" element={<CapacityOverview />} />
          <Route path="reports" element={<ExecutiveReports />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
