"use client";

import {
  Activity, Bell, CalendarDays, ChartNoAxesCombined, CheckSquare2, ClipboardCheck,
  ClipboardList, Clock3, FileBarChart2, Gauge, Headphones, LayoutDashboard,
  Network, NotebookTabs, ShieldAlert, UserRoundPlus, UsersRound,
} from "lucide-react";
import WorkspaceSwitcher from "./WorkspaceSwitcher";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const groups = [
  { name: "People", items: [
    { label: "Dashboard", code: "F14", icon: LayoutDashboard, href: "#overview" },
    { label: "Employee directory", code: "F16", icon: UsersRound, href: "#directory", action: "Add employee" },
    { label: "Departments & teams", code: "F17", icon: Network, href: "#departments" },
  ] },
  { name: "Time & delivery", items: [
    { label: "Attendance", code: "F01 · F04", icon: Clock3, href: "#attendance" },
    { label: "Daily work records", code: "F02", icon: NotebookTabs, disabled: true },
    { label: "Task accountability", code: "F03 · F12", icon: CheckSquare2, disabled: true },
    { label: "Weekly plans & reports", code: "F05 · F06", icon: ClipboardList, href: "#workforce-hours" },
    { label: "Leave management", code: "F07 · F08", icon: CalendarDays, href: "#leave-approvals" },
  ] },
  { name: "People development", items: [
    { label: "Performance overview", code: "F09 · F10 · F11", icon: ChartNoAxesCombined, href: "#performance" },
    { label: "Work evidence", code: "F13", icon: Activity, disabled: true },
    { label: "Notifications", code: "F15", icon: Bell, disabled: true },
    { label: "Employee support", code: "F18", icon: Headphones, disabled: true },
    { label: "Revision monitoring", code: "F19", icon: ShieldAlert, href: "#performance" },
    { label: "Check-in monitoring", code: "F20", icon: ClipboardCheck, href: "#attendance" },
    { label: "Working calendar", code: "F21", icon: CalendarDays, href: "#calendar" },
    { label: "Reports & analytics", code: "", icon: FileBarChart2, href: "#workforce-hours" },
  ] },
];

export default function HrSidebar({ onAddEmployee, previewMode = false }: { onAddEmployee: () => void; previewMode?: boolean }) {
  const dashboardHref = previewMode ? "/hr/dashboard?preview=1" : "/hr/dashboard";
  return (
    <aside className="hr-sidebar" aria-label="HR workspace navigation">
      <a href={`${dashboardHref}#overview`} className="hr-brand" aria-label="Synergy HR dashboard">
        <span className="hr-brand-mark">s<span>·</span></span>
        <span className="hr-brand-name">synergy</span>
      </a>
      <WorkspaceSwitcher />
      <div className="hr-sidebar-divider" />
      <TooltipProvider delayDuration={300}>
        <nav className="hr-nav">
          {groups.map((group) => (
            <section key={group.name} className="hr-nav-group" aria-label={group.name}>
              <h2>{group.name}</h2>
              {group.items.map(({ label, code, icon: Icon, href, disabled, action }) => {
                const content = (
                  <>
                    <Icon size={16} strokeWidth={1.8} />
                    <span className="hr-nav-label">{label}</span>
                    {code && <span className="hr-nav-code">{code}</span>}
                  </>
                );
                if (disabled) return (
                  <Tooltip key={label}>
                    <TooltipTrigger asChild><span className="hr-nav-link is-disabled" aria-disabled="true" tabIndex={0}>{content}</span></TooltipTrigger>
                    <TooltipContent side="right">This area is not connected to an HR workflow yet.</TooltipContent>
                  </Tooltip>
                );
                if (action) return <div key={label} className="hr-nav-action-row"><a href={`${dashboardHref}${href}`} className="hr-nav-link" aria-label={`${label}, ${code}`}>{content}</a><button type="button" className="hr-nav-add" aria-label="Add employee" title={previewMode ? "Unavailable in preview" : "Add employee"} disabled={previewMode} onClick={onAddEmployee}><UserRoundPlus size={14} /></button></div>;
                return <a key={label} href={`${dashboardHref}${href}`} className={`hr-nav-link${label === "Dashboard" ? " is-active" : ""}`} aria-label={`${label}${code ? `, ${code}` : ""}`}>{content}</a>;
              })}
            </section>
          ))}
        </nav>
      </TooltipProvider>
      <div className="hr-sidebar-bottom"><span className="hr-presence-dot" />Organization workspace <span className="hr-sidebar-build">HR</span></div>
    </aside>
  );
}
