
import EmployeeLayout from "../layouts/EmployeeLayout";

function EmployeeDashboard() {
  return (
    <EmployeeLayout>
      <header className="dashboard-header">
        <div>
          <h1>Good morning!</h1>
          <p>Here's your work overview for today.</p>
        </div>

        <div className="profile">
          <span>Employee</span>
          <div className="profile-avatar">E</div>
        </div>
      </header>

      <section className="dashboard-content">
        <h2>Overview</h2>
        <p>Your workspace at a glance.</p>
      </section>
    </EmployeeLayout>
  );
}

export default EmployeeDashboard;