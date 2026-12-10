import {
  CalendarDays,
  CalendarCheck,
  ChartNoAxesCombined,
  CircleHelp,
  Clock3,
  LayoutDashboard,
  ListChecks,
  Sparkles,
  UserRound,
  UsersRound,
} from "lucide-react";
import WorkspaceSwitcher from "./WorkspaceSwitcher";

function Sidebar({ isOpen = true, activeSection = "daily-log", onNavigate = () => {} }) {
  return (
    <aside
      id="employee-navigation"
      className={`sidebar${isOpen ? " sidebar-open" : " sidebar-collapsed"}`}
      aria-label="Employee navigation"
      aria-hidden={!isOpen}
    >
      <div className="sidebar-brand">
        <span className="brand-mark"><Sparkles size={19} /></span>
        <h2>Synergy</h2>
      </div>

      <WorkspaceSwitcher />

      <p className="sidebar-label">WORKSPACE</p>

      <nav className="sidebar-nav">
        <a className={`nav-link${activeSection === "overview" ? " active" : ""}`} href="/employee/dashboard#overview" onClick={onNavigate}>
          <LayoutDashboard size={17} /> Overview
        </a>
        <a className="nav-link" href="/employee/dashboard#overview" onClick={onNavigate}>
          <UsersRound size={17} /> My Work
        </a>
        <a className={`nav-link${activeSection === "tasks" ? " active" : ""}`} href="/employee/tasks" aria-current={activeSection === "tasks" ? "page" : undefined} onClick={onNavigate}>
          <ListChecks size={17} /> My Tasks
        </a>
        <a className={`nav-link${activeSection === "daily-log" ? " active" : ""}`} href="/employee/daily-log" aria-current={activeSection === "daily-log" ? "page" : undefined} onClick={onNavigate}>
          <Clock3 size={17} /> Daily Work Log
        </a>
        <a className={`nav-link${activeSection === "attendance" ? " active" : ""}`} href="/employee/attendance" aria-current={activeSection === "attendance" ? "page" : undefined} onClick={onNavigate}>
          <CalendarCheck size={17} /> Attendance
        </a>
        <a className="nav-link" href="/employee/dashboard#weekly-analytics" onClick={onNavigate}>
          <ChartNoAxesCombined size={17} /> Weekly Reports
        </a>
        <a className={`nav-link${activeSection === "leave" ? " active" : ""}`} href="/employee/leave" aria-current={activeSection === "leave" ? "page" : undefined} onClick={onNavigate}>
          <CalendarDays size={17} /> Leave Management
        </a>
        <span className="nav-link nav-link-disabled" aria-disabled="true" title="Performance is coming soon">
          <ChartNoAxesCombined size={17} /> Performance <span className="nav-soon">Soon</span>
        </span>
        <span className="nav-link nav-link-disabled" aria-disabled="true" title="Calendar is coming soon">
          <CalendarDays size={17} /> Calendar <span className="nav-soon">Soon</span>
        </span>
        <span className="nav-link nav-link-disabled" aria-disabled="true" title="Help and Requests are coming soon">
          <CircleHelp size={17} /> Help &amp; Requests <span className="nav-soon">Soon</span>
        </span>
        <a className="nav-link sidebar-profile-link" href="/employee/profile" onClick={onNavigate}>
          <UserRound size={17} /> My Profile
        </a>
      </nav>

      <div className="sidebar-bottom">
        <p>Employee Workspace</p>
      </div>
    </aside>
  );
}

export default Sidebar;
