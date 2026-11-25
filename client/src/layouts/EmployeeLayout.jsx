
import Sidebar from "../components/layout/Sidebar";
import Topbar from "../components/layout/Topbar";

function EmployeeLayout({
  children,
  employee,
  onOpenProfile,
  onGoDashboard,
  isProfilePage,
}) {
  return (
    <div className="dashboard-layout">
      <Sidebar />

      <main className="dashboard-main">
        <Topbar
          employee={employee}
          onOpenProfile={onOpenProfile}
          onGoDashboard={onGoDashboard}
          isProfilePage={isProfilePage}
        />

        {children}
      </main>
    </div>
  );
}

export default EmployeeLayout;