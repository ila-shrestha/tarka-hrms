
"use client";

import { useRouter } from "next/navigation";
import EmployeeLayout from "../../../layouts/EmployeeLayout";
import { employee } from "../../../data/employee";

export default function DashboardLayout({ children }) {
  const router = useRouter();

  return (
    <EmployeeLayout
      employee={employee}
      activeSection="overview"
      onOpenProfile={() => router.push("/employee/profile")}
      onGoDashboard={() => router.push("/employee/dashboard")}
    >
      {children}
    </EmployeeLayout>
  );
}
