"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useEmployeeProfile } from "@/contexts/EmployeeProfileContext";
import ManagerSidebar from "./ManagerSidebar";
import Topbar from "./Topbar";

export default function ManagerWorkspaceLayout({ children }: { children: ReactNode }) {
  const { employee } = useEmployeeProfile();
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  useEffect(() => {
    if (employee.role === "hr_admin") router.replace("/hr/dashboard");
    if (employee.role === "employee") router.replace("/employee/dashboard");
  }, [employee.role, router]);
  if (employee.role !== "manager") return null;
  return (
    <div className={"hr-shell manager-shell" + (sidebarOpen ? " hr-shell-sidebar-open" : "")}>
      <ManagerSidebar onNavigate={() => setSidebarOpen(false)} />
      {sidebarOpen && <button type="button" className="hr-sidebar-backdrop" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
      <main className="hr-main">
        <Topbar employee={employee} onOpenProfile={() => router.push("/manager/profile")} onGoDashboard={() => router.push("/manager/dashboard")} isProfilePage={pathname === "/manager/profile"} sidebarOpen={sidebarOpen} onToggleSidebar={() => setSidebarOpen(!sidebarOpen)} />
        {children}
      </main>
    </div>
  );
}