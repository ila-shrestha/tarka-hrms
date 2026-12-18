"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDays, CalendarCheck2, ChartNoAxesCombined, ChevronDown, Clock3,
  LayoutDashboard, ListChecks, LogOut, Plus, UserRound, UsersRound,
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import WorkspaceSwitcher from "./WorkspaceSwitcher";

type HrSidebarProps = { onNavigate?: () => void; readOnly?: boolean };

export default function HrSidebar({ onNavigate, readOnly = false }: HrSidebarProps) {
  const router = useRouter();
  const pathname = usePathname();

  function logout() {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    router.replace("/");
  }

  function linkClass(href: string) {
    const active = pathname === href || (href !== "/hr/dashboard" && pathname.startsWith(`${href}/`));
    return `hr-nav-link${active ? " is-active" : ""}`;
  }

  function navigate(href: string) {
    onNavigate?.();
    router.push(href);
  }

  return (
    <aside className="hr-sidebar" aria-label="HR workspace navigation">
      <Link href="/hr/dashboard" onClick={onNavigate} className="hr-brand" aria-label="Karyomi HR dashboard">
        <span className="hr-brand-mark">k<span>·</span></span>
        <span className="hr-brand-name">Karyomi</span>
      </Link>
      <WorkspaceSwitcher />
      <div className="hr-sidebar-divider" />

      <nav className="hr-nav" aria-label="HR navigation">
        <Link href="/hr/dashboard" onClick={onNavigate} className={linkClass("/hr/dashboard")}><LayoutDashboard size={16}/><span className="hr-nav-label">Dashboard</span></Link>
        <Link href="/hr/profile" onClick={onNavigate} className={linkClass("/hr/profile")}><UserRound size={16}/><span className="hr-nav-label">My Profile</span></Link>

        <Collapsible defaultOpen className="hr-nav-group">
          <CollapsibleTrigger className="hr-nav-group-trigger"><span>My Workspace</span><ChevronDown size={15} aria-hidden="true"/></CollapsibleTrigger>
          <CollapsibleContent className="hr-nav-subgroup">
            <Link href="/hr/workspace/attendance" onClick={onNavigate} className={linkClass("/hr/workspace/attendance")}><CalendarCheck2 size={15}/><span className="hr-nav-label">My Attendance</span></Link>
            <Link href="/hr/workspace/work-log" onClick={onNavigate} className={linkClass("/hr/workspace/work-log")}><Clock3 size={15}/><span className="hr-nav-label">My Work Log</span></Link>
            <Link href="/hr/workspace/tasks" onClick={onNavigate} className={linkClass("/hr/workspace/tasks")}><ListChecks size={15}/><span className="hr-nav-label">My Tasks &amp; Time Tracking</span></Link>
            <Link href="/hr/workspace/weekly-reports" onClick={onNavigate} className={linkClass("/hr/workspace/weekly-reports")}><ChartNoAxesCombined size={15}/><span className="hr-nav-label">My Weekly Plan &amp; Reports</span></Link>
            <Link href="/hr/workspace/leave-balance" onClick={onNavigate} className={linkClass("/hr/workspace/leave-balance")}><CalendarDays size={15}/><span className="hr-nav-label">My Leave &amp; Balance</span></Link>
          </CollapsibleContent>
        </Collapsible>

        <Collapsible defaultOpen className="hr-nav-group">
          <CollapsibleTrigger className="hr-nav-group-trigger"><span>Employee Management</span><ChevronDown size={15} aria-hidden="true"/></CollapsibleTrigger>
          <CollapsibleContent className="hr-nav-subgroup">
            <button type="button" className="hr-nav-link" onClick={() => navigate("/hr/employees/new")} disabled={readOnly} title={readOnly ? "Available to HR accounts" : undefined}>
              <Plus size={15}/><span className="hr-nav-label">Create Employee</span>
            </button>
            <Link href="/hr/employees" onClick={onNavigate} className={linkClass("/hr/employees")}><UsersRound size={15}/><span className="hr-nav-label">Manage Employee</span></Link>
          </CollapsibleContent>
        </Collapsible>

        <Link href="/hr/leave" onClick={onNavigate} className={linkClass("/hr/leave")}><CalendarDays size={16}/><span className="hr-nav-label">Leave Management</span></Link>
        <Link href="/hr/reports" onClick={onNavigate} className={linkClass("/hr/reports")}><ChartNoAxesCombined size={16}/><span className="hr-nav-label">Reports</span></Link>
        <Link href="/hr/calendar" onClick={onNavigate} className={linkClass("/hr/calendar")}><CalendarDays size={16}/><span className="hr-nav-label">Calendar &amp; Holidays</span></Link>
      </nav>

      <div className="hr-sidebar-bottom">
        <span className="hr-presence-dot"/> HR workspace
        <button type="button" className="hr-logout-button" onClick={logout}><LogOut size={15}/><span>Logout</span></button>
      </div>
    </aside>
  );
}
