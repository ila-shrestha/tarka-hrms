
function Topbar({ employee, onOpenProfile, onGoDashboard, isProfilePage }) {
  const initials = employee.name
    .split(" ")
    .map((part) => part[0])
    .join("");

  return (
    <header className="topbar">
      <button
        type="button"
        className="topbar-home"
        onClick={onGoDashboard}
      >
        Synergy 
      </button>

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