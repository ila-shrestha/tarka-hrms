"use client";

import { Bell, CalendarDays, CheckSquare, Clock3, UsersRound } from "lucide-react";
import Link from "next/link";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DataState, ManagerPage, Panel } from "./ManagerUI";
import { useManagerData } from "./useManagerData";
import type { Overview } from "./types";
import { useAttendance } from "@/features/attendance/useAttendance";

export default function ManagerOverview() {
  const { data, loading, error, refresh } = useManagerData<{ dashboard: Overview }>("/manager/dashboard", 30000);
  const overview = data?.dashboard;
  const personal = useAttendance();
  const metrics = overview ? [
    { title: "Direct reports", value: overview.team.total, icon: UsersRound, href: "/manager/team" },
    { title: "Working now", value: overview.attendanceToday.working, icon: Clock3, href: "/manager/attendance" },
    { title: "Pending leave", value: overview.leave.pendingRequests, icon: CalendarDays, href: "/manager/leave" },
    { title: "On leave today", value: overview.leave.onLeaveToday, icon: CalendarDays, href: "/manager/leave" },
    { title: "Tasks in progress", value: overview.tasks.inProgress, icon: CheckSquare, href: "/manager/tasks" },
    { title: "Unread notifications", value: overview.unreadNotifications, icon: Bell, href: "/manager/notifications" },
  ] : [];
  return <ManagerPage title="Team overview">
    <DataState loading={loading} error={error} retry={refresh} empty={!overview}>
      <div className="manager-stats">{metrics.map(({ title, value, icon: Icon, href }) =>
        <Link key={title} href={href} className="manager-stat-link"><Card className="hr-card manager-stat"><Icon size={18}/><span>{title}</span><strong>{value}</strong></Card></Link>
      )}</div>
      {overview && <div className="manager-content-grid">
        <Panel title="My attendance" description="Your personal attendance uses the same employee attendance APIs.">
          <div className="manager-summary-list"><div><span>Current state</span><strong>{personal.loading ? "Loading…" : personal.error ? "Unavailable" : personal.state?.status.replaceAll("-", " ")}</strong></div><div><span>Session started</span><strong>{personal.state?.checkInAt ? new Date(personal.state.checkInAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "—"}</strong></div></div>
          {personal.error && <p role="alert">{personal.error}</p>}
          <div className="manager-actions">{personal.state?.status === "not-checked-in" && <button className="manager-text-link" disabled={personal.busy} onClick={() => void personal.runAction("checkIn")}>Start work</button>}{personal.state?.status === "working" && <><button className="manager-text-link" disabled={personal.busy} onClick={() => void personal.runAction("startBreak")}>Start break</button><button className="manager-text-link" disabled={personal.busy} onClick={() => void personal.runAction("checkOut")}>End work</button></>}{personal.state?.status === "on-break" && <><button className="manager-text-link" disabled={personal.busy} onClick={() => void personal.runAction("endBreak")}>End break</button><button className="manager-text-link" disabled={personal.busy} onClick={() => void personal.runAction("checkOut")}>End work</button></>}</div>
          {personal.notice && <p role="status">{personal.notice}</p>}
        </Panel>
        <Panel title="Attendance today" description="Live status of active direct reports.">
          <div className="manager-summary-list">{[["Working", overview.attendanceToday.working], ["On break", overview.attendanceToday.onBreak], ["Not started", overview.attendanceToday.notStarted]].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
          <Link className="manager-text-link" href="/manager/attendance">View attendance →</Link>
        </Panel>
        <Panel title="Team task status" description="Assignments across your direct reports.">
          <div className="manager-summary-list">{[["To do", overview.tasks.todo], ["In progress", overview.tasks.inProgress], ["Done", overview.tasks.done], ["Overdue", overview.tasks.overdue]].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
          <Link className="manager-text-link" href="/manager/tasks">View team tasks →</Link>
        </Panel>
      </div>}
    </DataState>
  </ManagerPage>;
}
