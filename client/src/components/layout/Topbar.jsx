
import { Menu } from "lucide-react";

function Topbar({ employee, onOpenProfile, onGoDashboard, isProfilePage, sidebarOpen = true, onToggleSidebar }) {
  const initials = employee.name
    .split(" ")
    .map((part) => part[0])
    .join("");

  return (
    <header className={`topbar${sidebarOpen ? " sidebar-open-topbar" : ""}`}>
      <div className="topbar-leading">
        <button
          type="button"
          className="menu-toggle"
          onClick={onToggleSidebar}
          aria-label={sidebarOpen ? "Hide navigation menu" : "Show navigation menu"}
          aria-expanded={sidebarOpen}
          aria-controls="employee-navigation"
        >
          <Menu size={21} strokeWidth={2} />
        </button>
        <button
          type="button"
          className="topbar-home"
          onClick={onGoDashboard}
        >
          Synergy
        </button>
      </div>

      <button
        type="button"
        className="topbar-profile"
        onClick={onOpenProfile}
        aria-label="Open employee profile"
        aria-current={isProfilePage ? "page" : undefined}
      >
        <span className="topbar-avatar">{initials}</span>

        <span className="topbar-user">
          <strong>{employee.name}</strong>
          <small>{employee.designation}</small>
        </span>
      </button>
    </header>
  );
}

export default Topbar;
