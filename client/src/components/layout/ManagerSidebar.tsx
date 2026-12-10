"use client";

import { useRouter, usePathname } from "next/navigation";
import { CalendarDays, CalendarCheck2, ChartNoAxesCombined, ChevronDown, Clock3, LayoutDashboard, ListChecks, LogOut, UserRound, UsersRound } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import WorkspaceSwitcher from "./WorkspaceSwitcher";

export default function ManagerSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const linkClass = (href: string) => `hr-nav-link${pathname === href ? " is-active" : ""}`;

  function logout() {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    router.replace("/");
  }

  return (
    <aside className="manager-sidebar hr-sidebar" aria-label="Manager workspace navigation">
      <a href="/manager/dashboard" className="manager-brand hr-brand"><span className="manager-brand-mark hr-brand-mark">s<span>·</span></span><strong>synergy</strong></a>
      <WorkspaceSwitcher />
      <div className="hr-sidebar-divider" />
      <nav className="manager-nav hr-nav" aria-label="Manager navigation">
        <a href="/manager/dashboard" onClick={onNavigate} className={linkClass("/manager/dashboard")}><LayoutDashboard size={16}/><span className="hr-nav-label">Dashboard</span></a>
        <a href="/employee/profile" onClick={onNavigate} className={linkClass("/employee/profile")}><UserRound size={16}/><span className="hr-nav-label">My Profile</span></a>
        <Collapsible defaultOpen className="hr-nav-group">
          <CollapsibleTrigger className="hr-nav-group-trigger"><span>My Workspace</span><ChevronDown size={15} aria-hidden="true"/></CollapsibleTrigger>
          <CollapsibleContent className="hr-nav-subgroup">
            <a href="/employee/attendance" onClick={onNavigate} className={linkClass("/employee/attendance")}><CalendarCheck2 size={15}/><span className="hr-nav-label">My Attendance</span></a>
            <a href="/employee/daily-log" onClick={onNavigate} className={linkClass("/employee/daily-log")}><Clock3 size={15}/><span className="hr-nav-label">My Work Log</span></a>
            <a href="/employee/tasks" onClick={onNavigate} className={linkClass("/employee/tasks")}><ListChecks size={15}/><span className="hr-nav-label">My Tasks &amp; Time Tracking</span></a>
            <a href="/employee/dashboard#weekly-analytics" onClick={onNavigate} className="hr-nav-link"><ChartNoAxesCombined size={15}/><span className="hr-nav-label">My Weekly Plan &amp; Reports</span></a>
            <a href="/employee/leave" onClick={onNavigate} className={linkClass("/employee/leave")}><CalendarDays size={15}/><span className="hr-nav-label">My Leave &amp; Balance</span></a>
          </CollapsibleContent>
        </Collapsible>
        <a href="/manager/dashboard#manager-team" onClick={onNavigate} className="hr-nav-link"><UsersRound size={16}/><span className="hr-nav-label">My Team</span></a>
        <a href="/manager/dashboard#manager-leave" onClick={onNavigate} className="hr-nav-link"><CalendarDays size={16}/><span className="hr-nav-label">Leave Approvals</span></a>
        <a href="/manager/dashboard#manager-hours" onClick={onNavigate} className="hr-nav-link"><ChartNoAxesCombined size={16}/><span className="hr-nav-label">Team Reports</span></a>
      </nav>
      <div className="hr-sidebar-bottom"><span className="hr-presence-dot"/>Manager workspace<button type="button" className="hr-logout-button" onClick={logout}><LogOut size={15}/><span>Logout</span></button></div>
    </aside>
  );
}
