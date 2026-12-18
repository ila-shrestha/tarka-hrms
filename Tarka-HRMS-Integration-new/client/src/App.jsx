
import { useState } from "react";
import Login from "./features/pages/Login";
import EmployeeDashboard from "./features/pages/EmployeeDashboard";
import EmployeeProfile from "./features/pages/EmployeeProfile";
import EmployeeLayout from "./layouts/EmployeeLayout";
import { employee as initialEmployee } from "./data/employee";

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [activePage, setActivePage] = useState("dashboard");
  const [employee, setEmployee] = useState(initialEmployee);

  function handleProfileSave(updatedInfo) {
    setEmployee((current) => ({
      ...current,
      ...updatedInfo,
    }));
  }

  if (!isLoggedIn) {
    return <Login onLogin={() => setIsLoggedIn(true)} />;
  }

  return (
    <EmployeeLayout
      employee={employee}
      onOpenProfile={() => setActivePage("profile")}
      onGoDashboard={() => setActivePage("dashboard")}
      isProfilePage={activePage === "profile"}
    >
      {activePage === "profile" ? (
        <EmployeeProfile
          employee={employee}
          onSave={handleProfileSave}
        />
      ) : (
        <EmployeeDashboard employee={employee} />
      )}
    </EmployeeLayout>
  );
}

export default App;
