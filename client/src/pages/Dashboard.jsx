import { useAuth } from "../AuthContext.jsx";
import { workspaces } from "../workspaces.js";
import EmployeeOverview from "./employee/EmployeeOverview.jsx";
import ManagerOverview from "./manager/ManagerOverview.jsx";
import ProjectOverview from "./project-manager/ProjectOverview.jsx";
import HrOverview from "./hr/HrOverview.jsx";
import PayrollOverview from "./payroll/PayrollOverview.jsx";
import { ExecutiveOverview } from "./leadership/LeadershipPages.jsx";

export default function Dashboard() {
  const { user } = useAuth();
  if (user.role === "Employee") return <EmployeeOverview />;
  if (user.role === "Manager") return <ManagerOverview />;
  if (user.role === "ProjectManager") return <ProjectOverview />;
  if (user.role === "HR") return <HrOverview />;
  if (user.role === "Payroll") return <PayrollOverview />;
  if (user.role === "Leadership") return <ExecutiveOverview />;

  const roleName = workspaces[user.role]?.name ?? user.role;
  return (
    <main className="workspace-page">
      <h1>Welcome, {user.name}</h1>
      <p className="workspace-intro">You are signed in to the {roleName} workspace.</p>
    </main>
  );
}
