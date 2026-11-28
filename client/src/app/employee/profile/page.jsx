
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import EmployeeProfile from "../../../features/pages/EmployeeProfile";
import { employee } from "../../../data/employee";

export default function ProfilePage() {
  const router = useRouter();
  const [currentEmployee, setCurrentEmployee] = useState(employee);

  function handleSave(updatedProfile) {
    setCurrentEmployee((current) => ({
      ...current,
      ...updatedProfile,
    }));
    alert("Profile updated for this session.");
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => router.push("/employee/dashboard")}
        style={{ margin: "20px 28px", cursor: "pointer" }}
      >
        ← Back to Dashboard
      </button>

      <EmployeeProfile
        employee={currentEmployee}
        onSave={handleSave}
      />
    </div>
  );
}
