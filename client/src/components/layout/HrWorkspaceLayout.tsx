"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import Topbar from "@/components/layout/Topbar";
import HrSidebar from "@/components/layout/HrSidebar";
import { useEmployeeProfile } from "@/contexts/EmployeeProfileContext";

export default function HrWorkspaceLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { employee } = useEmployeeProfile();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const previewMode = employee.role === "employee";

  useEffect(() => {
    if (employee.role === "manager") router.replace("/manager/dashboard");
  }, [employee.role, router]);

  if (employee.role === "manager") return null;

  const profile = {
    name: employee.name,
    designation: employee.designation,
    id: employee.id,
    email: employee.email,
    phone: employee.phone,
    department: employee.department,
    manager: employee.manager,
    joiningDate: employee.joiningDate,
    status: employee.status,
  };

  return (
    <div className={`hr-shell${sidebarOpen ? " hr-shell-sidebar-open" : ""}`}>
      <HrSidebar
        readOnly={previewMode}
        onNavigate={() => {
          if (window.matchMedia("(max-width: 850px)").matches) setSidebarOpen(false);
        }}
      />
      {sidebarOpen && <button type="button" className="hr-sidebar-backdrop" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
      <main className="hr-main">
        <Topbar
          employee={profile}
          onOpenProfile={() => router.push("/hr/profile")}
          onGoDashboard={() => router.push("/hr/dashboard")}
          isProfilePage={pathname === "/hr/profile"}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((open) => !open)}
        />
        {children}
      </main>
    </div>
  );
}
