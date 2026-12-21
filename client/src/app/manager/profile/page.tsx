"use client";

import EmployeeProfile from "@/features/pages/EmployeeProfile";
import { useEmployeeProfile } from "@/contexts/EmployeeProfileContext";

export default function ManagerProfilePage() {
  const { employee, setEmployee } = useEmployeeProfile();
  return <EmployeeProfile employee={employee} onSave={(updates: Partial<typeof employee>) => setEmployee(current => ({ ...current, ...updates }))}/>;
}