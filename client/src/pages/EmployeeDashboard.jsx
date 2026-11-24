
function EmployeeDashboard({ employee }) {
  return (
    <>
      <header className="dashboard-header">
        <div>
          <h1>Good morning, {employee.name.split(" ")[0]}!</h1>
          <p>Here's your work overview for today.</p>
        </div>
      </header>

      <section className="dashboard-content">
        <h2>Overview</h2>
        <p>Your workspace at a glance.</p>
      </section>
    </>
  );
}

export default EmployeeDashboard;