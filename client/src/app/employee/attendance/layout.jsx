"use client";

import { useRouter } from "next/navigation";
import EmployeeLayout from "../../../layouts/EmployeeLayout";
import { employee } from "../../../data/employee";

export default function AttendanceLayout({ children }) {
  const router = useRouter();

  return (
    <EmployeeLayout
      employee={employee}
      activeSection="attendance"
      onOpenProfile={() => router.push("/employee/profile")}
      onGoDashboard={() => router.push("/employee/dashboard")}
    >
      {children}
    </EmployeeLayout>
  );
}
