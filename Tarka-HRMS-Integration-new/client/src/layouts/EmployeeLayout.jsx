
import { useEffect, useState } from "react";
import Sidebar from "../components/layout/Sidebar";
import Topbar from "../components/layout/Topbar";

function EmployeeLayout({
  children,
  employee,
  onOpenProfile,
  onGoDashboard,
  isProfilePage,
  activeSection = "daily-log",
}) {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  useEffect(() => {
    const id = window.setTimeout(() => {
      if (window.matchMedia("(max-width: 760px)").matches) setSidebarOpen(false);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  function toggleSidebar() {
    setSidebarOpen((open) => !open);
  }

  function closeSidebar() {
    if (window.matchMedia("(max-width: 760px)").matches) setSidebarOpen(false);
  }

  return (
    <div className={`dashboard-layout${sidebarOpen ? " sidebar-visible" : " sidebar-hidden"}`}>
      <Sidebar isOpen={sidebarOpen} activeSection={activeSection} onNavigate={closeSidebar} />
      {sidebarOpen && (
        <button
          className="sidebar-backdrop"
          type="button"
          aria-label="Close navigation menu"
          onClick={closeSidebar}
        />
      )}

      <main className="dashboard-main">
        <Topbar
          employee={employee}
          onOpenProfile={onOpenProfile}
          onGoDashboard={onGoDashboard}
          isProfilePage={isProfilePage}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={toggleSidebar}
        />

        {children}
      </main>
    </div>
  );
}

export default EmployeeLayout;
