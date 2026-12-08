
"use client";

import {
  CalendarCheck2,
  ChartNoAxesCombined,
  LayoutDashboard,
  UsersRound,
} from "lucide-react";
import Link from "next/link";
import WorkspaceSwitcher from "./WorkspaceSwitcher";

export default function ManagerSidebar() {
  return (
    <aside
      className="manager-sidebar"
      aria-label="Manager workspace navigation"
    >
      <Link href="/manager/dashboard" className="manager-brand">
        <span className="manager-brand-mark">s<span>·</span></span>
        <strong>synergy</strong>
      </Link>

      <WorkspaceSwitcher />

      <p className="manager-nav-label">MANAGER WORKSPACE</p>

      <nav className="manager-nav">
        <Link href="/manager/dashboard">
          <LayoutDashboard size={16} />
          Overview
        </Link>

        <Link href="/manager/team">
          <UsersRound size={16} />
          My team
        </Link>

        <Link href="/manager/leave">
          <CalendarCheck2 size={16} />
          Leave approvals
        </Link>

        <Link href="/manager/attendace">
          <ChartNoAxesCombined size={16} />
          Team hours
        </Link>
      </nav>

      <div className="manager-sidebar-foot">
        <span />
        Leadership workspace
      </div>
    </aside>
  );
}
