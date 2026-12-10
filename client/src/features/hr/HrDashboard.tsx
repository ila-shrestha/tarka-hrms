"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRight, CalendarDays, Check,
  CheckCircle2, Clock3, RefreshCw, UsersRound, X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip as UiTooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { apiRequest } from "@/lib/api";
import EmployeeDashboard from "@/features/pages/EmployeeDashboard";
import type { HrEmployeeProfile } from "@/components/layout/HrWorkspaceLayout";
import HrEmployeeDirectory from "./HrEmployeeDirectory";
import HrPerformanceWave from "./HrPerformanceWave";
import { useHrDashboard } from "./useHrDashboard";
import type { EmployeeRecord } from "./types";

const dateLabel = (date: string | null | undefined, options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) => {
  if (!date) return "Date not set";
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime()) ? "Date not set" : new Intl.DateTimeFormat(undefined, options).format(parsed);
};

function SummarySkeleton() {
  return <div className="hr-summary-skeleton">{Array.from({ length: 4 }, (_, index) => <div key={index}><Skeleton className="hr-skeleton-stat-label"/><Skeleton className="hr-skeleton-stat-value"/></div>)}</div>;
}

function WorkforceOverview({ data, loading, previewMode }: { data: ReturnType<typeof useHrDashboard>["data"]; loading: boolean; previewMode: boolean }) {
  const total = data.departments.reduce((sum, department) => sum + Number(department.totalEmployees || 0), 0);
  const active = data.departments.reduce((sum, department) => sum + Number(department.activeEmployees || 0), 0);
  const recentCutoff = new Date(); recentCutoff.setDate(recentCutoff.getDate() - 30);
  const newPeople = data.employees.filter((employee) => employee.joinDate && new Date(employee.joinDate) >= recentCutoff).length;
  const metrics = [
    { label: "Total employees", value: previewMode ? undefined : total, note: previewMode ? "HR access required" : `${active} active in directory`, tone: "mint" },
    { label: "Present today", value: previewMode ? undefined : data.attendance?.present, note: previewMode ? "HR access required" : data.attendance ? `${data.attendance.working} working · ${data.attendance.onBreak} on break` : "Attendance unavailable", tone: "lime" },
    { label: "Pending leave", value: previewMode ? undefined : data.pendingLeaves.length, note: previewMode ? "HR access required" : "Requests waiting for review", tone: "peach" },
    { label: "New employees", value: previewMode ? undefined : newPeople, note: previewMode ? "HR access required" : "Joined in the last 30 days", tone: "blue" },
  ];
  return (
    <section className="hr-overview-band" aria-label="Workforce overview">
      <div className="hr-overview-copy"><span className="hr-eyebrow hr-eyebrow-light">WORKFORCE OVERVIEW</span><h1>A clear view of your people.</h1><p>{previewMode ? "Organization details are only available to HR accounts." : "Workforce, attendance and team activity at a glance."}</p><div className="hr-overview-date"><CalendarDays size={14}/>{new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(new Date())}<span>·</span> {previewMode ? "restricted preview" : "live workspace"}</div></div>
      {loading ? <SummarySkeleton/> : <div className="hr-overview-stats">{metrics.map(({ label, value, note, tone }) => <div className={`hr-overview-stat tone-${tone}`} key={label}><div className="hr-overview-stat-top"><span>{label}</span></div><strong>{value === undefined ? "—" : value.toLocaleString()}</strong><small>{note}</small></div>)}</div>}
    </section>
  );
}

function DepartmentDistribution({ departments, loading, previewMode }: { departments: ReturnType<typeof useHrDashboard>["data"]["departments"]; loading: boolean; previewMode: boolean }) {
  const rows = departments.map((item) => ({ department: item.department || "Unassigned", active: Number(item.activeEmployees || 0), total: Number(item.totalEmployees || 0) }));
  return <Card id="departments" className="hr-card hr-department-card">
    <CardHeader className="hr-section-header"><div><CardTitle>Departments at a glance</CardTitle><CardDescription>Active and total employee distribution.</CardDescription></div></CardHeader>
    <CardContent className="hr-department-content">{loading ? <div className="hr-chart-loading"><Skeleton/><Skeleton/><Skeleton/></div> : rows.length ? <><div className="hr-department-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={rows.slice(0, 6)} layout="vertical" margin={{ top: 0, right: 10, left: 2, bottom: 0 }} barCategoryGap={14}><CartesianGrid horizontal={false} stroke="#edf1ec"/><XAxis type="number" hide/><YAxis type="category" dataKey="department" axisLine={false} tickLine={false} width={108} tick={{ fill: "#6d8077", fontSize: 11 }}/><Tooltip cursor={{ fill: "#f4f8f2" }} contentStyle={{ borderRadius: 12, borderColor: "#e1eae3", fontSize: 12 }}/><Bar dataKey="total" name="People" fill="#b6c8ad" radius={[0, 6, 6, 0]} barSize={9}/><Bar dataKey="active" name="Active" fill="#23977f" radius={[0, 6, 6, 0]} barSize={9}/></BarChart></ResponsiveContainer></div><div className="hr-chart-legend"><span><i className="legend-total"/> Total</span><span><i className="legend-active"/> Active</span></div><div className="hr-department-foot">{rows.length} departments <span>·</span> {rows.reduce((sum, item) => sum + item.active, 0)} active people</div></> : <EmptyMessage icon={<UsersRound size={18}/>} title={previewMode ? "Department data unavailable" : "No department records yet"} detail={previewMode ? "Sign in with an HR account to view organization departments." : "Department totals will appear when employee records include a department."}/>}</CardContent>
  </Card>;
}

function AttendanceAnalytics({ data, loading, previewMode }: { data: ReturnType<typeof useHrDashboard>["data"]; loading: boolean; previewMode: boolean }) {
  const peopleById = new Map(data.employees.map((person) => [person.id, person]));
  const deptTotals = new Map<string, number>();
  for (const row of data.hours) {
    const department = peopleById.get(row.employeeId)?.department || "Unassigned";
    deptTotals.set(department, (deptTotals.get(department) || 0) + Number(row.workedHours || 0));
  }
  const chartData = [...deptTotals].map(([department, hours]) => ({ department, hours: Math.round(hours * 10) / 10 })).sort((a, b) => b.hours - a.hours).slice(0, 5);
  const average = data.hours.length ? data.hours.reduce((sum, row) => sum + Number(row.workedHours || 0), 0) / data.hours.length : 0;
  return <Card id="attendance" className="hr-card hr-attendance-card">
    <CardHeader className="hr-section-header"><div><CardTitle>Attendance &amp; work hours</CardTitle><CardDescription>Recorded work time for the current month, grouped by department.</CardDescription></div><span className="hr-month-tag"><Clock3 size={13}/>{new Intl.DateTimeFormat(undefined, { month: "long" }).format(new Date())}</span></CardHeader>
    <CardContent className="hr-attendance-content">{loading ? <Skeleton className="hr-attendance-skeleton"/> : previewMode ? <EmptyMessage icon={<Clock3 size={18}/>} title="Work hours unavailable" detail="Sign in with an HR account to view organization attendance."/> : <>
      <div className="hr-attendance-summary"><div><span>Recorded hours</span><strong>{data.hours.reduce((sum, row) => sum + Number(row.workedHours || 0), 0).toLocaleString(undefined, { maximumFractionDigits: 1 })}<small>h</small></strong></div><div><span>Avg. per employee</span><strong>{average.toLocaleString(undefined, { maximumFractionDigits: 1 })}<small>h</small></strong></div><div><span>Sessions</span><strong>{data.hours.reduce((sum, row) => sum + Number(row.sessions || 0), 0)}</strong></div></div>
      {chartData.length ? <div className="hr-attendance-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={chartData} margin={{ top: 10, right: 8, left: -22, bottom: 0 }}><CartesianGrid vertical={false} stroke="#e9efeb" strokeDasharray="3 6"/><XAxis dataKey="department" axisLine={false} tickLine={false} tick={{ fill: "#8a9991", fontSize: 10 }}/><YAxis axisLine={false} tickLine={false} tick={{ fill: "#a2ada6", fontSize: 10 }}/><Tooltip cursor={{ fill: "#f1f7f2" }} formatter={(value) => [`${value} h`, "Logged time"]} contentStyle={{ borderRadius: 12, borderColor: "#dfe9e3", fontSize: 12 }}/><Bar dataKey="hours" name="Hours" fill="#438d72" radius={[6, 6, 0, 0]} maxBarSize={42} isAnimationActive animationDuration={750}/></BarChart></ResponsiveContainer></div> : <EmptyMessage icon={<Clock3 size={18}/>} title="No recorded work hours for this month" detail="Hours show after employees record work sessions."/>}
      <div className="hr-attendance-presence"><span className="hr-presence-dot"/><span><strong>{data.attendance?.present ?? "—"}</strong> present today</span><span className="hr-presence-detail">{data.attendance ? `${data.attendance.absent} not checked in · ${data.attendance.working} currently working` : "Today's summary is unavailable"}</span></div>
    </>}</CardContent>
  </Card>;
}

function LeaveApprovalCentre({ requests, loading, previewMode, onReviewed, onMessage }: { requests: ReturnType<typeof useHrDashboard>["data"]["pendingLeaves"]; loading: boolean; previewMode: boolean; onReviewed: () => void; onMessage: (message: string, error?: boolean) => void }) {
  const [working, setWorking] = useState<number | null>(null);
  async function review(id: number, decision: "approved" | "rejected") {
    setWorking(id);
    try {
      const result = await apiRequest(`/leave/requests/${id}/review`, { method: "PATCH", body: JSON.stringify({ decision }) });
      onMessage(result.message || `Leave request ${decision}.`); onReviewed();
    } catch (error) { onMessage(error instanceof Error ? error.message : "Leave request could not be reviewed.", true); }
    finally { setWorking(null); }
  }
  return <Card id="leave-approvals" className="hr-card hr-leave-card">
    <CardHeader className="hr-section-header"><div><CardTitle>Leave approval centre</CardTitle><CardDescription>{previewMode ? "Live leave requests require HR access." : "Requests waiting for an HR decision."}</CardDescription></div><Badge variant="secondary" className="hr-count-badge">{loading ? "…" : previewMode ? "Unavailable" : `${requests.length} pending`}</Badge></CardHeader>
    <CardContent className="hr-leave-content">{loading ? <div className="hr-leave-skeletons">{[0,1,2].map((item) => <Skeleton key={item}/>)}</div> : requests.length ? requests.slice(0, 4).map((request) => <article key={request.id} className="hr-leave-request"><span className="hr-leave-avatar">{(request.employeeName || "?").split(/\s+/).map((part) => part[0]).slice(0,2).join("")}</span><div className="hr-leave-copy"><strong>{request.employeeName}</strong><span>{request.leaveType} <i>·</i> {request.days} {request.days === 1 ? "day" : "days"}</span><small>{dateLabel(request.startDate)} — {dateLabel(request.endDate)}{request.reason ? ` · ${request.reason}` : ""}</small></div><div className="hr-leave-actions"><TooltipProvider delayDuration={300}><UiTooltip><TooltipTrigger asChild><Button variant="ghost" size="icon" aria-label={`Approve leave for ${request.employeeName}`} className="hr-approve-button" disabled={previewMode || working === request.id} onClick={() => void review(request.id, "approved")}><Check size={15}/></Button></TooltipTrigger><TooltipContent>{previewMode ? "Unavailable in preview" : "Approve request"}</TooltipContent></UiTooltip><UiTooltip><TooltipTrigger asChild><Button variant="ghost" size="icon" aria-label={`Reject leave for ${request.employeeName}`} className="hr-reject-button" disabled={previewMode || working === request.id} onClick={() => void review(request.id, "rejected")}><X size={15}/></Button></TooltipTrigger><TooltipContent>{previewMode ? "Unavailable in preview" : "Decline request"}</TooltipContent></UiTooltip></TooltipProvider></div></article>) : <EmptyMessage icon={<CheckCircle2 size={18}/>} title={previewMode ? "Leave data unavailable" : "Nothing waiting on you"} detail={previewMode ? "Sign in with an HR account to view and review leave requests." : "New leave requests will appear here for review."}/>}</CardContent>
  </Card>;
}

function TaskAccountability({ rows, loading, previewMode }: { rows: ReturnType<typeof useHrDashboard>["data"]["taskCompletion"]; loading: boolean; previewMode: boolean }) {
  const overview = rows.slice().sort((a, b) => b.completionRate - a.completionRate).slice(0, 5);
  return <Card id="task-accountability" className="hr-card hr-task-card"><CardHeader className="hr-section-header"><div><CardTitle>Task accountability</CardTitle><CardDescription>Completion progress across employees with assigned work.</CardDescription></div></CardHeader><CardContent className="hr-task-content">{loading ? <div className="hr-task-skeletons">{[0,1,2,3].map((item)=><Skeleton key={item}/>)}</div> : overview.length ? overview.map((row) => <div className="hr-task-row" key={row.employeeId}><div className="hr-task-row-head"><span>{row.fullName}</span><strong>{Number(row.completionRate).toFixed(0)}%</strong></div><div className="hr-task-progress"><span style={{ width: `${Math.max(0, Math.min(100, Number(row.completionRate)))}%` }}/></div><small>{row.doneTasks} complete <i>·</i> {row.inProgressTasks} in progress <i>·</i> {row.todoTasks} to do</small></div>) : <EmptyMessage icon={<CheckCircle2 size={18}/>} title={previewMode ? "Task data unavailable" : "No assigned tasks to report"} detail={previewMode ? "Sign in with an HR account to view employee task records." : "Task totals appear after work is assigned in the task workspace."}/>}</CardContent></Card>;
}

function PeopleTimeline({ employees, cycles, leaves, previewMode }: { employees: EmployeeRecord[]; cycles: ReturnType<typeof useHrDashboard>["data"]["cycles"]; leaves: ReturnType<typeof useHrDashboard>["data"]["pendingLeaves"]; previewMode: boolean }) {
  const events: { id: string; name: string; detail: string; date: string; kind: "join" | "leave" }[] = [
    ...employees.filter((person) => person.joinDate).map((person) => ({ id: `employee-${person.id}`, name: person.fullName, detail: `${person.jobTitle || "Team member"}${person.department ? ` · ${person.department}` : ""}`, date: person.joinDate as string, kind: "join" as const })),
    ...leaves.filter((request) => request.createdAt).map((request) => ({ id: `leave-${request.id}`, name: `${request.employeeName} requested leave`, detail: `${request.leaveType} · ${request.days} days`, date: request.createdAt as string, kind: "leave" as const })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 4);
  const upcomingCycles = cycles.filter((cycle) => new Date(cycle.startDate).getTime() >= new Date(new Date().setHours(0,0,0,0)).getTime()).sort((a,b)=>a.startDate.localeCompare(b.startDate)).slice(0,3);
  return <>
    <Card className="hr-card hr-timeline-card"><CardHeader className="hr-section-header"><div><CardTitle>Employee activity timeline</CardTitle><CardDescription>Recent employee start dates and leave requests.</CardDescription></div></CardHeader><CardContent className="hr-timeline-content">{events.length ? <div className="hr-timeline-list">{events.map((event, index) => <div className="hr-timeline-item" key={event.id}><span className={`hr-timeline-mark mark-${index}`}>{event.kind === "join" ? <UsersRound size={14}/> : <CalendarDays size={14}/>}</span><span className="hr-timeline-line"/><div><strong>{event.name}{event.kind === "join" ? " joined" : ""}</strong><p>{event.detail}</p><small>{dateLabel(event.date, { month: "long", day: "numeric", year: "numeric" })}</small></div></div>)}</div> : <EmptyMessage icon={<UsersRound size={18}/>} title={previewMode ? "Activity data unavailable" : "No recent people activity"} detail={previewMode ? "Sign in with an HR account to view employee activity." : "Join dates and submitted leave requests will appear here."}/>}</CardContent></Card>
    <Card id="calendar" className="hr-card hr-calendar-card"><CardHeader className="hr-section-header"><div><CardTitle>Working calendar</CardTitle><CardDescription>Review cycle milestones in your organization.</CardDescription></div></CardHeader><CardContent className="hr-calendar-content">{upcomingCycles.length ? upcomingCycles.map((cycle) => <div className="hr-cycle-row" key={cycle.id}><span className="hr-cycle-date"><b>{new Date(cycle.startDate).getDate()}</b><small>{new Intl.DateTimeFormat(undefined,{month:"short"}).format(new Date(cycle.startDate))}</small></span><div><strong>{cycle.name}</strong><span>Review cycle <i>·</i> ends {dateLabel(cycle.endDate)}</span></div><Badge variant={cycle.status === "open" ? "active" : "subtle"}>{cycle.status}</Badge></div>) : <EmptyMessage icon={<CalendarDays size={18}/>} title={previewMode ? "Calendar data unavailable" : "No upcoming review cycles"} detail={previewMode ? "Sign in with an HR account to view organization review cycles." : "The calendar reflects review cycles configured for your organization."}/>}</CardContent></Card>
  </>;
}

function EmptyMessage({ icon, title, detail }: { icon: React.ReactNode; title: string; detail: string }) {
  return <div className="hr-empty-message"><span>{icon}</span><strong>{title}</strong><p>{detail}</p></div>;
}

export default function HrDashboard({ employee, addEmployeeOpen, onAddEmployeeOpenChange, previewMode = false }: { employee: HrEmployeeProfile; addEmployeeOpen: boolean; onAddEmployeeOpenChange: (open: boolean) => void; previewMode?: boolean }) {
  const { data, loading, errors, refresh } = useHrDashboard(previewMode);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const showMessage = (text: string, error = false) => {
    setNotice({ text, error }); window.setTimeout(() => setNotice(null), 4500);
  };
  const activeRows = useMemo(() => data.departments.map((item) => Number(item.activeEmployees || 0)), [data.departments]);
  return <div className="hr-dashboard-page" id="overview">
    <AnimatePresence>{notice && <motion.div className={`hr-toast${notice.error ? " is-error" : ""}`} role={notice.error ? "alert" : "status"} initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}><span>{notice.error ? <X size={15}/> : <Check size={15}/>}</span>{notice.text}</motion.div>}</AnimatePresence>
    <div className="hr-page-heading"><div><span className="hr-eyebrow">{new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(new Date()).toUpperCase()} <i>·</i> PEOPLE OPERATIONS</span><p>Organization dashboard</p></div><div className="hr-page-actions">{previewMode ? <Badge variant="outline" className="hr-data-source is-preview"><span/>HR preview - restricted data</Badge> : <><Badge variant="outline" className="hr-data-source"><span/>Live organization data</Badge><Button variant="outline" size="sm" onClick={refresh} disabled={loading}><RefreshCw size={14} className={loading ? "hr-spin" : ""}/> Refresh</Button></>}</div></div>
    {previewMode && <div className="hr-preview-notice" role="status"><span>PREVIEW</span><p>Organization records and HR actions are available to authorized HR accounts.</p></div>}
    {errors.length > 0 && <div className="hr-data-errors" role="alert"><div><strong>Some dashboard data could not be loaded.</strong><span>{errors.slice(0, 3).join(" · ")}{errors.length > 3 ? ` · +${errors.length - 3} more` : ""}</span></div><Button variant="outline" size="sm" onClick={refresh}><RefreshCw size={13}/> Retry</Button></div>}
    <EmployeeDashboard employee={employee} workspaceLabel="HR workspace" />
    <WorkforceOverview data={data} loading={loading} previewMode={previewMode}/>
    <div className="hr-overview-grid"><DepartmentDistribution departments={data.departments} loading={loading} previewMode={previewMode}/><AttendanceAnalytics data={data} loading={loading} previewMode={previewMode}/></div>
    <div className="hr-main-grid"><div className="hr-main-column"><LeaveApprovalCentre requests={data.pendingLeaves} loading={loading} previewMode={previewMode} onReviewed={refresh} onMessage={showMessage}/><HrPerformanceWave ratings={data.ratings} reviews={data.reviews} previewMode={previewMode}/><HrEmployeeDirectory employees={data.employees} loading={loading} open={addEmployeeOpen} previewMode={previewMode} onOpenChange={onAddEmployeeOpenChange} onCreated={refresh} onMessage={showMessage}/></div><aside className="hr-aside-column"><TaskAccountability rows={data.taskCompletion} loading={loading} previewMode={previewMode}/><PeopleTimeline employees={data.employees} cycles={data.cycles} leaves={data.pendingLeaves} previewMode={previewMode}/><Card id="workforce-hours" className="hr-card hr-report-card"><span className="hr-eyebrow">REPORTS &amp; ANALYTICS</span><h3>Numbers with context.</h3><p>{previewMode ? "Organization metrics are restricted to HR accounts." : `${activeRows.reduce((sum, value) => sum + value, 0)} active employee records across ${data.departments.length} departments. Monthly hours reflect submitted work sessions.`}</p><a href="#attendance">Explore work hours <ArrowUpRight size={14}/></a></Card></aside></div>
    <footer className="hr-footer"><span>Synergy <i>·</i> People operations</span><span>{previewMode ? "Organization data is restricted to HR accounts." : "Organization metrics are sourced from your HRMS records."}</span></footer>
  </div>;
}
