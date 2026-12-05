"use client";

import { CalendarCheck2, ChartNoAxesCombined, LayoutDashboard, UsersRound } from "lucide-react";
import WorkspaceSwitcher from "./WorkspaceSwitcher";

export default function ManagerSidebar() {
  return <aside className="manager-sidebar" aria-label="Manager workspace navigation">
    <a href="/manager/dashboard" className="manager-brand"><span className="manager-brand-mark">s<span>·</span></span><strong>synergy</strong></a>
    <WorkspaceSwitcher/>
    <p className="manager-nav-label">MANAGER WORKSPACE</p>
    <nav className="manager-nav"><a href="#manager-overview"><LayoutDashboard size={16}/>Overview</a><a href="#manager-team"><UsersRound size={16}/>My team</a><a href="#manager-leave"><CalendarCheck2 size={16}/>Leave approvals</a><a href="#manager-hours"><ChartNoAxesCombined size={16}/>Team hours</a></nav>
    <div className="manager-sidebar-foot"><span/>Leadership workspace</div>
  </aside>;
}
