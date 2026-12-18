function Sidebar() {
  return (
    <aside className="sidebar">
      <div>
        <h2>Karyomi</h2>
      </div>

      <p className="sidebar-label">WORKSPACE</p>

      <nav className="sidebar-nav">
        <a className="nav-link active" href="#">Overview</a>
        <a className="nav-link" href="#">My Work</a>
        <a className="nav-link" href="#">Task Planning</a>
        <a className="nav-link" href="#">Daily Work Log</a>
        <a className="nav-link" href="#">Weekly Reports</a>
        <a className="nav-link" href="#">Leave Management</a>
        <a className="nav-link" href="#">Performance</a>
        <a className="nav-link" href="#">Calendar</a>
        <a className="nav-link" href="#">Help & Requests</a>
      </nav>

      <div className="sidebar-bottom">
        <p>Employee Workspace</p>
      </div>
    </aside>
  );
}

export default Sidebar;
