
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "../components/layout/Sidebar";
import Topbar from "../components/layout/Topbar";
import HrSidebar from "../components/layout/HrSidebar";
import ManagerSidebar from "../components/layout/ManagerSidebar";

function EmployeeLayout({
  children,
  employee,
  onOpenProfile,
  onGoDashboard,
  isProfilePage,
  activeSection = "daily-log",
}) {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const role = employee?.role || "employee";

  useEffect(() => {
    const id = window.setTimeout(() => {
      const breakpoint = role === "employee" ? 760 : 850;
      if (window.matchMedia(`(max-width: ${breakpoint}px)`).matches) setSidebarOpen(false);
    }, 0);
    return () => window.clearTimeout(id);
  }, [role]);

  function toggleSidebar() {
    setSidebarOpen((open) => !open);
  }

  function closeSidebar() {
    const breakpoint = role === "employee" ? 760 : 850;
    if (window.matchMedia(`(max-width: ${breakpoint}px)`).matches) setSidebarOpen(false);
  }

  if (role === "hr_admin" || role === "manager") {
    return (
      <div className={`hr-shell${sidebarOpen ? " hr-shell-sidebar-open" : ""}`}>
        {role === "hr_admin" ? (
          <HrSidebar
            onNavigate={closeSidebar}
            onAddEmployee={() => router.push("/hr/dashboard?createEmployee=1")}
          />
        ) : <ManagerSidebar onNavigate={closeSidebar} />}
        {sidebarOpen && <button type="button" className="hr-sidebar-backdrop" aria-label="Close navigation" onClick={closeSidebar} />}
        <main className="hr-main">
          <Topbar
            employee={employee}
            onOpenProfile={onOpenProfile}
            onGoDashboard={() => router.push(role === "hr_admin" ? "/hr/dashboard" : "/manager/dashboard")}
            isProfilePage={isProfilePage}
            sidebarOpen={sidebarOpen}
            onToggleSidebar={toggleSidebar}
          />
          {children}
        </main>
      </div>
    );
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
