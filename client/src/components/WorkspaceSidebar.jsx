import { useRef } from "react";
import { Link, NavLink } from "react-router-dom";
import SurgeWordmark from "./SurgeWordmark.jsx";
import WorkspaceIcon from "./WorkspaceIcon.jsx";

export default function WorkspaceSidebar({ workspace, collapsed, onCollapse, mobileOpen, onMobileToggle }) {
  const mobileButton = useRef(null);

  function closeMobileMenu() {
    if (!mobileOpen) return;
    onMobileToggle();
    mobileButton.current?.focus();
  }

  function onSidebarKeyDown(event) {
    if (event.key === "Escape" && mobileOpen) {
      event.preventDefault();
      closeMobileMenu();
    }
  }

  return (
    <aside className="workspace-sidebar" onKeyDown={onSidebarKeyDown}>
      <div className="workspace-sidebar-brand">
        <Link className="workspace-brand-link" to="/" onClick={closeMobileMenu}>
          <SurgeWordmark />
        </Link>
        <button className="workspace-icon-button workspace-collapse" type="button" onClick={onCollapse}
          aria-expanded={!collapsed} aria-controls="workspace-navigation"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
          <WorkspaceIcon name="panel" />
        </button>
        <button className="workspace-icon-button workspace-mobile-menu" type="button" ref={mobileButton}
          onClick={onMobileToggle} aria-expanded={mobileOpen} aria-controls="workspace-navigation"
          aria-label={mobileOpen ? "Close navigation" : "Open navigation"}>
          <WorkspaceIcon name="menu" />
        </button>
      </div>

      <nav id="workspace-navigation" className="workspace-navigation" aria-label={workspace.name + " workspace"}>
        <p className="workspace-role-label">{workspace.name} workspace</p>
        <ul>
          {workspace.pages.map(({ label, to, icon }) => (
            <li key={to}>
              <NavLink to={to} end={to === "/"} onClick={closeMobileMenu}
                className="workspace-nav-item" title={label}>
                <WorkspaceIcon name={icon} />
                <span className="workspace-nav-label">{label}</span>
              </NavLink>
            </li>
          ))}
          {workspace.planned?.map(({ label, icon }) => (
            <li key={label}>
              <span className="workspace-nav-item workspace-nav-planned" title={label + " (planned)"}>
                <WorkspaceIcon name={icon} />
                <span className="workspace-nav-label">{label}<small>Planned</small></span>
              </span>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}
