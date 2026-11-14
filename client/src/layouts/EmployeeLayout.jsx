import Sidebar from "./Sidebar";

function EmployeeLayout({ children }) {
  return (
    <div className="dashboard-layout">
      <Sidebar />

      <main className="dashboard-main">
        {children}
      </main>
    </div>
  );
}

export default EmployeeLayout;