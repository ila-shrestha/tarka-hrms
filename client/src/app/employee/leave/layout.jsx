"use client";

import { useRouter } from "next/navigation";
import EmployeeLayout from "../../../layouts/EmployeeLayout";
import { employee } from "../../../data/employee";

export default function LeaveStudioLayout({ children }) {
  const router = useRouter();

  return (
    <EmployeeLayout
      employee={employee}
      activeSection="leave"
      onOpenProfile={() => router.push("/employee/profile")}
      onGoDashboard={() => router.push("/employee/dashboard")}
    >
      {children}
    </EmployeeLayout>
  );
}
