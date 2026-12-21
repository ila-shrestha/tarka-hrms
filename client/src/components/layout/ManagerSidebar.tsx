"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, CalendarDays, CalendarCheck2, ChartNoAxesCombined, ChevronDown, Clock3, LayoutDashboard, ListChecks, LogOut, UserRound, UsersRound } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import WorkspaceSwitcher from "./WorkspaceSwitcher";

export default function ManagerSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const linkClass = (href: string) => "hr-nav-link" + (pathname === href || pathname.startsWith(href + "/") ? " is-active" : "");
  function logout() {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    router.replace("/");
  }
  return (
    <aside className="hr-sidebar" aria-label="Manager workspace navigation">
      <Link href="/manager/dashboard" onClick={onNavigate} className="hr-brand"><span className="hr-brand-mark">s<span>·</span></span><span className="hr-brand-name">synergy</span></Link>
      <WorkspaceSwitcher />
      <div className="hr-sidebar-divider" />
      <nav className="hr-nav" aria-label="Manager navigation">
        <Link href="/manager/dashboard" onClick={onNavigate} className={linkClass("/manager/dashboard")}><LayoutDashboard size={16}/><span className="hr-nav-label">Dashboard</span></Link>
        <Link href="/manager/profile" onClick={onNavigate} className={linkClass("/manager/profile")}><UserRound size={16}/><span className="hr-nav-label">My Profile</span></Link>
        <Collapsible defaultOpen className="hr-nav-group">
          <CollapsibleTrigger className="hr-nav-group-trigger"><span>My Workspace</span><ChevronDown size={15}/></CollapsibleTrigger>
          <CollapsibleContent className="hr-nav-subgroup">
            <Link href="/manager/workspace/attendance" onClick={onNavigate} className={linkClass("/manager/workspace/attendance")}><CalendarCheck2 size={15}/><span>My Attendance</span></Link>
            <Link href="/manager/workspace/work-log" onClick={onNavigate} className={linkClass("/manager/workspace/work-log")}><Clock3 size={15}/><span>My Work Log</span></Link>
            <Link href="/manager/workspace/tasks" onClick={onNavigate} className={linkClass("/manager/workspace/tasks")}><ListChecks size={15}/><span>My Tasks &amp; Time Tracking</span></Link>
            <Link href="/manager/workspace/leave" onClick={onNavigate} className={linkClass("/manager/workspace/leave")}><CalendarDays size={15}/><span>My Leave &amp; Balance</span></Link>
          </CollapsibleContent>
        </Collapsible>
        <Link href="/manager/team" onClick={onNavigate} className={linkClass("/manager/team")}><UsersRound size={16}/><span>My Team</span></Link>
        <Link href="/manager/attendance" onClick={onNavigate} className={linkClass("/manager/attendance")}><CalendarCheck2 size={16}/><span>Team Attendance</span></Link>
        <Link href="/manager/leave" onClick={onNavigate} className={linkClass("/manager/leave")}><CalendarDays size={16}/><span>Leave Management</span></Link>
        <Link href="/manager/tasks" onClick={onNavigate} className={linkClass("/manager/tasks")}><ChartNoAxesCombined size={16}/><span>Team Tasks</span></Link>
        <Link href="/manager/notifications" onClick={onNavigate} className={linkClass("/manager/notifications")}><Bell size={16}/><span>Notifications</span></Link>
      </nav>
      <div className="hr-sidebar-bottom"><span className="hr-presence-dot"/> Manager workspace<button type="button" className="hr-logout-button" onClick={logout}><LogOut size={15}/>Logout</button></div>
    </aside>
  );
}