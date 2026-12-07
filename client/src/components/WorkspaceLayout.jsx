import { useId, useRef, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { defaultWorkspace, workspaces, workspacePageNames } from "../workspaces.js";
import { EmployeeProvider, useEmployee } from "../pages/employee/employeeDemo.jsx";
import { ManagerProvider, useManager } from "../pages/manager/ManagerDemoProvider.jsx";
import { PayrollProvider } from "../pages/payroll/PayrollProvider.jsx";
import { LeadershipProvider } from "../pages/leadership/LeadershipProvider.jsx";
import WorkspaceIcon from "./WorkspaceIcon.jsx";
import WorkspaceSidebar from "./WorkspaceSidebar.jsx";
import "../workspace.css";

function HeaderMenu({ name, icon, children }) {
  const [open, setOpen] = useState(false);
  const button = useRef(null);
  const panelId = useId();

  function handleKeyDown(event) {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
      button.current.focus();
    }
  }

  function closeWhenFocusLeaves(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }

  return (
    <div className="workspace-header-menu" onKeyDown={handleKeyDown} onBlur={closeWhenFocusLeaves}>
      <button className="workspace-icon-button" type="button" aria-label={name} title={name} ref={button}
        aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((value) => !value)}>
        <WorkspaceIcon name={icon} />
      </button>
      <div className="workspace-popover" id={panelId} hidden={!open} onClick={(event) => {
        if (event.target.closest("a")) setOpen(false);
      }}>{children}</div>
    </div>
  );
}

function Notifications() {
  const employee = useEmployee();
  const manager = useManager();
  const managerPending = manager?.metrics?.pending ?? 0;
  const suggestions = employee?.visibleSuggestions.length ?? 0;
  const pending = employee?.requests.filter(({ status }) => status === "Pending").length ?? 0;

  return (
    <HeaderMenu name="Notifications" icon="bell">
      <h2>Notifications</h2>
      <p className="workspace-muted">{employee || manager ? "Workspace reminders" : "Live notifications are unavailable."}</p>
      {employee && (
        <ul className="workspace-notifications">
          {suggestions > 0 && <li><Link to="/timesheets#suggestions">{suggestions} sample suggested {suggestions === 1 ? "entry" : "entries"} to review</Link></li>}
          {pending > 0 && <li><Link to="/leave/history">{pending} pending leave {pending === 1 ? "request" : "requests"}</Link></li>}
          {!suggestions && !pending && <li>No workspace reminders right now.</li>}
        </ul>
      )}
      {manager && (
        <ul className="workspace-notifications">
          {managerPending > 0
            ? <li><Link to="/manager/approvals">{managerPending} team {managerPending === 1 ? "request" : "requests"} to review</Link></li>
            : <li>No team requests to review.</li>}
        </ul>
      )}
    </HeaderMenu>
  );
}

function WorkspaceFrame({ user, logout }) {
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const workspace = workspaces[user.role] ?? defaultWorkspace;
  const page = workspacePageNames[pathname.toLowerCase().replace(/\/+$/, "") || "/"] ?? "Page not found";
  const layoutClass = [
    "workspace",
    collapsed && "workspace-sidebar-collapsed",
    mobileOpen && "workspace-mobile-open",
  ].filter(Boolean).join(" ");

  return (
    <div className={layoutClass}>
      <a className="workspace-skip-link" href="#workspace-content">Skip to content</a>
      <WorkspaceSidebar workspace={workspace} collapsed={collapsed}
        onCollapse={() => setCollapsed((value) => !value)}
        mobileOpen={mobileOpen} onMobileToggle={() => setMobileOpen((value) => !value)} />

      <header className="workspace-topbar">
        <nav className="workspace-breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Workspace</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{page}</span>
        </nav>
        <div className="workspace-header-actions">
          <Notifications />
          <HeaderMenu name="User profile" icon="user">
            <h2>{user.name}</h2>
            <p className="workspace-muted">{workspace.name}</p>
            <button className="workspace-button-secondary workspace-signout" type="button" onClick={logout}>Sign out</button>
          </HeaderMenu>
        </div>
      </header>

      <div className="workspace-content" id="workspace-content" tabIndex={-1}>
        <Outlet />
      </div>
    </div>
  );
}

export default function WorkspaceLayout() {
  const { user, logout } = useAuth();
  // Role providers share data across their pages. The user ID key resets their state when accounts change.
  if (user.role === "Manager") {
    return (
      <ManagerProvider key={user.id}>
        <WorkspaceFrame user={user} logout={logout} />
      </ManagerProvider>
    );
  }
  if (user.role === "Payroll") {
    return <PayrollProvider key={user.id}><WorkspaceFrame user={user} logout={logout} /></PayrollProvider>;
  }
  if (user.role === "Leadership") {
    return <LeadershipProvider key={user.id}><WorkspaceFrame user={user} logout={logout} /></LeadershipProvider>;
  }
  if (user.role !== "Employee") return <WorkspaceFrame user={user} logout={logout} />;

  return (
    <EmployeeProvider key={user.id}>
      <WorkspaceFrame user={user} logout={logout} />
    </EmployeeProvider>
  );
}
