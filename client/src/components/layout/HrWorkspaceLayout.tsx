"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Topbar from "@/components/layout/Topbar";
import HrSidebar from "@/components/layout/HrSidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { apiRequest } from "@/lib/api";

type HrUser = { email?: string; role?: string; mustChangePassword?: boolean };
export type HrEmployeeProfile = { name: string; designation: string; id?: string; email?: string; department?: string; phone?: string; manager?: string; joiningDate?: string; status?: string };

export default function HrWorkspaceLayout({ children, onAddEmployee }: { children: (profile: HrEmployeeProfile, previewMode: boolean) => React.ReactNode; onAddEmployee: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<HrUser | null>(null);
  const [profile, setProfile] = useState<HrEmployeeProfile>({ name: "", designation: "" });
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [error, setError] = useState("");
  const [previewMode, setPreviewMode] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const token = sessionStorage.getItem("token");
      const storedUser = sessionStorage.getItem("user");
      if (!token || !storedUser) { router.replace("/"); return; }
      let sessionUser: HrUser;
      try { sessionUser = JSON.parse(storedUser); }
      catch { sessionStorage.removeItem("token"); sessionStorage.removeItem("user"); router.replace("/"); return; }
      if (sessionUser.role !== "hr_admin" && sessionUser.role !== "employee") {
        const destination = sessionUser.role === "manager" ? "/manager/dashboard" : "/employee/dashboard";
        router.replace(destination);
        return;
      }
      setPreviewMode(sessionUser.role !== "hr_admin");
      if (sessionUser.mustChangePassword) { router.replace("/employee/change-password"); return; }
      setUser(sessionUser);
      try {
        const result = await apiRequest("/employees/me");
        if (!cancelled && result.employee) setProfile({
          name: result.employee.fullName || sessionUser.email || "HR team",
          designation: result.employee.jobTitle || "",
          id: result.employee.employeeCode,
          email: result.employee.email || sessionUser.email,
          department: result.employee.department || "",
          phone: result.employee.phone || "",
          manager: result.employee.managerName || "",
          joiningDate: result.employee.joinDate || "",
          status: result.employee.status || "",
        });
      } catch (reason) {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "Profile details could not be loaded.");
      } finally { if (!cancelled) setLoading(false); }
    };
    void load();
    return () => { cancelled = true; };
  }, [router, pathname]);

  if (loading) return <main className="hr-loading"><Skeleton className="hr-loading-sidebar"/><div className="hr-loading-main"><Skeleton className="hr-loading-header"/><Skeleton className="hr-loading-hero"/><div className="hr-loading-grid"><Skeleton/><Skeleton/><Skeleton/></div></div></main>;

  return (
    <div className={`hr-shell${sidebarOpen ? " hr-shell-sidebar-open" : ""}`}>
      <HrSidebar
        onAddEmployee={previewMode ? undefined : onAddEmployee}
        readOnly={previewMode}
        onNavigate={() => {
          if (window.matchMedia("(max-width: 850px)").matches) setSidebarOpen(false);
        }}
      />
      {sidebarOpen && <button type="button" className="hr-sidebar-backdrop" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
      <main className="hr-main">
        <Topbar
          employee={profile}
          onOpenProfile={() => document.getElementById("overview")?.scrollIntoView({ behavior: "smooth" })}
          onGoDashboard={() => router.push("/hr/dashboard")}
          isProfilePage={false}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((open) => !open)}
        />
        {error && <div className="hr-profile-notice" role="alert">Profile details are unavailable: {error}</div>}
        {user && children(profile, previewMode)}
      </main>
    </div>
  );
}
