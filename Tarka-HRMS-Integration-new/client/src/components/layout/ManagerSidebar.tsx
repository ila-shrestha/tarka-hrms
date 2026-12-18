"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDays, CalendarCheck, ChartNoAxesCombined, ClipboardCheck,
  ClipboardList, Clock3, LayoutDashboard, LogOut, Settings2, UsersRound,
  UserRound, BriefcaseBusiness, ChevronDown, CalendarRange, FileBarChart,
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

const groups = [
  { title: "My Workspace", icon: BriefcaseBusiness, items: [
    ["My Attendance", "/manager/my-workspace/attendance", CalendarCheck],
    ["My Work Log", "/manager/my-workspace/work-log", Clock3],
    ["My Tasks & Time Tracking", "/manager/my-workspace/tasks", ClipboardList],
    ["My Weekly Plan & Reports", "/manager/my-workspace/reports", FileBarChart],
    ["My Leave & Balance", "/manager/my-workspace/leave", CalendarDays],
  ]},
  { title: "Team Management", icon: UsersRound, items: [
    ["My Teams", "/manager/team", UsersRound],
    ["Team Members", "/manager/team/members", UserRound],
    ["Team Settings", "/manager/team/settings", Settings2],
  ]},
  { title: "Task Management", icon: ClipboardCheck, items: [
    ["Assign Tasks", "/manager/tasks/assign", ClipboardCheck],
    ["Manage Tasks", "/manager/tasks", ClipboardList],
    ["Task Accountability", "/manager/tasks/accountability", ChartNoAxesCombined],
  ]},
  { title: "Attendance & Leave", icon: CalendarRange, items: [
    ["Team Attendance", "/manager/attendance", CalendarCheck],
    ["Leave Approvals", "/manager/leave", CalendarDays],
  ]},
];

export default function ManagerSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const active = (href: string) => pathname === href || (href !== "/manager/dashboard" && pathname.startsWith(href + "/"));
  const logout = () => {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    router.replace("/");
  };

  return <aside className="manager-sidebar" aria-label="Manager workspace navigation">
    <Link href="/manager/dashboard" className="manager-brand"><span className="manager-brand-mark">t<span>·</span></span><strong>Tarka HRMS</strong></Link>
    <nav className="manager-nav">
      <Link className={active("/manager/dashboard") ? "active" : ""} href="/manager/dashboard"><LayoutDashboard size={17}/>Dashboard</Link>
      <Link className={active("/manager/profile") ? "active" : ""} href="/manager/profile"><UserRound size={17}/>My Profile</Link>
      {groups.map((group) => {
        const Icon = group.icon;
        const open = group.items.some(([, href]) => active(href as string));
        return <Collapsible key={group.title} defaultOpen={open} className="manager-nav-group">
          <CollapsibleTrigger className="manager-nav-group-trigger"><Icon size={17}/><span>{group.title}</span><ChevronDown className="manager-chevron" size={15}/></CollapsibleTrigger>
          <CollapsibleContent className="manager-nav-subitems">
            {group.items.map(([label, href, ItemIcon]) => {
              const SubIcon = ItemIcon as typeof Icon;
              return <Link key={href as string} className={active(href as string) ? "active" : ""} href={href as string}><SubIcon size={15}/>{label as string}</Link>;
            })}
          </CollapsibleContent>
        </Collapsible>;
      })}
      <Link className={active("/manager/performance") ? "active" : ""} href="/manager/performance"><ChartNoAxesCombined size={17}/>Team Performance & Reports</Link>
      <Link className={active("/manager/calendar") ? "active" : ""} href="/manager/calendar"><CalendarDays size={17}/>Team Calendar</Link>
    </nav>
    <button type="button" className="manager-logout" onClick={logout}><LogOut size={17}/>Logout</button>
  </aside>;
}
