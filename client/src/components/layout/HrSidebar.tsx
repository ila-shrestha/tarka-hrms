"use client";

import { useRouter, usePathname } from "next/navigation";
import {
  CalendarDays, ChevronDown, Clock3, LayoutDashboard, ListChecks,
  LogOut, Plus, UserRound, UsersRound, FileBarChart2, CalendarCheck2,
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import WorkspaceSwitcher from "./WorkspaceSwitcher";

type HrSidebarProps = { onAddEmployee?: () => void; onNavigate?: () => void; readOnly?: boolean };

export default function HrSidebar({ onAddEmployee, onNavigate, readOnly = false }: HrSidebarProps) {
  const router = useRouter();
  const pathname = usePathname();

  function logout() {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    router.replace("/");
  }

  const linkClass = (href: string) => `hr-nav-link${pathname === href ? " is-active" : ""}`;
  const goToCreateEmployee = () => {
    onNavigate?.();
    if (readOnly) return;
    if (onAddEmployee) onAddEmployee();
    else router.push("/hr/dashboard?createEmployee=1");
  };

  return (
    <aside className="hr-sidebar" aria-label="HR workspace navigation">
      <a href="/hr/dashboard" className="hr-brand" aria-label="Synergy HR dashboard">
        <span className="hr-brand-mark">s<span>·</span></span>
        <span className="hr-brand-name">synergy</span>
      </a>
      <WorkspaceSwitcher />
      <div className="hr-sidebar-divider" />

      <nav className="hr-nav" aria-label="HR navigation">
        <a href="/hr/dashboard" onClick={onNavigate} className={linkClass("/hr/dashboard")}>
          <LayoutDashboard size={16} /><span className="hr-nav-label">Dashboard</span>
        </a>
        <a href="/employee/profile" onClick={onNavigate} className={linkClass("/employee/profile")}>
          <UserRound size={16} /><span className="hr-nav-label">My Profile</span>
        </a>

        <Collapsible defaultOpen className="hr-nav-group">
          <CollapsibleTrigger className="hr-nav-group-trigger">
            <span>My Workspace</span><ChevronDown size={15} aria-hidden="true" />
          </CollapsibleTrigger>
          <CollapsibleContent className="hr-nav-subgroup">
            <a href="/employee/attendance" onClick={onNavigate} className={linkClass("/employee/attendance")}><CalendarCheck2 size={15}/><span className="hr-nav-label">My Attendance</span></a>
            <a href="/employee/daily-log" onClick={onNavigate} className={linkClass("/employee/daily-log")}><Clock3 size={15}/><span className="hr-nav-label">My Work Log</span></a>
            <a href="/employee/tasks" onClick={onNavigate} className={linkClass("/employee/tasks")}><ListChecks size={15}/><span className="hr-nav-label">My Tasks &amp; Time Tracking</span></a>
            <a href="/employee/dashboard#weekly-analytics" onClick={onNavigate} className="hr-nav-link"><FileBarChart2 size={15}/><span className="hr-nav-label">My Weekly Plan &amp; Reports</span></a>
            <a href="/employee/leave" onClick={onNavigate} className={linkClass("/employee/leave")}><CalendarDays size={15}/><span className="hr-nav-label">My Leave &amp; Balance</span></a>
          </CollapsibleContent>
        </Collapsible>

        <Collapsible defaultOpen className="hr-nav-group">
          <CollapsibleTrigger className="hr-nav-group-trigger">
            <span>Employee Management</span><ChevronDown size={15} aria-hidden="true" />
          </CollapsibleTrigger>
          <CollapsibleContent className="hr-nav-subgroup">
            <button type="button" className="hr-nav-link" onClick={goToCreateEmployee} disabled={readOnly} title={readOnly ? "Available to HR accounts" : undefined}>
              <Plus size={15}/><span className="hr-nav-label">Create Employee</span>
            </button>
            <a href="/hr/dashboard#directory" onClick={onNavigate} className="hr-nav-link"><UsersRound size={15}/><span className="hr-nav-label">Manage Employee</span></a>
          </CollapsibleContent>
        </Collapsible>

        <a href="/hr/dashboard#leave-approvals" onClick={onNavigate} className="hr-nav-link"><CalendarDays size={16}/><span className="hr-nav-label">Leave Management</span></a>
        <a href="/hr/dashboard#workforce-hours" onClick={onNavigate} className="hr-nav-link"><FileBarChart2 size={16}/><span className="hr-nav-label">Reports</span></a>
        <a href="/hr/dashboard#calendar" onClick={onNavigate} className="hr-nav-link"><CalendarDays size={16}/><span className="hr-nav-label">Calendar &amp; Holidays</span></a>
      </nav>

      <div className="hr-sidebar-bottom">
        <span className="hr-presence-dot" /> HR workspace
        <button type="button" className="hr-logout-button" onClick={logout}>
          <LogOut size={15} /><span>Logout</span>
        </button>
      </div>
    </aside>
  );
}
