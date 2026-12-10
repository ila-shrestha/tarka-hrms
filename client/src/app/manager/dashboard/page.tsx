"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Check, Clock3, RefreshCw, UsersRound, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiRequest } from "@/lib/api";
import Topbar from "@/components/layout/Topbar";
import ManagerSidebar from "@/components/layout/ManagerSidebar";
import EmployeeDashboard from "@/features/pages/EmployeeDashboard";

type Person = { id: number; fullName: string; email?: string; jobTitle?: string; department?: string; status?: string; employeeCode?: string };
type Leave = { id: number; employeeName: string; leaveType: string; startDate: string; endDate: string; days: number };
type Hours = { employeeId: number; fullName: string; month: string; workedHours: number; sessions: number };

export default function ManagerDashboardPage() {
  const router = useRouter();
  const [profile, setProfile] = useState({ name: "", designation: "", id: "", email: "", phone: "", department: "", manager: "", joiningDate: "", status: "" });
  const [team, setTeam] = useState<Person[]>([]);
  const [hours, setHours] = useState<Hours[]>([]);
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [retry, setRetry] = useState(0);
  const [working, setWorking] = useState<number | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const totalHours = useMemo(() => hours.reduce((sum, row) => sum + Number(row.workedHours || 0), 0), [hours]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true); setError("");
      const token = sessionStorage.getItem("token");
      let user;
      try { user = JSON.parse(sessionStorage.getItem("user") || "null"); } catch { user = null; }
      if (!token || !user) { router.replace("/"); return; }
      if (user.role !== "manager") { router.replace(user.role === "hr_admin" ? "/hr/dashboard" : "/employee/dashboard"); return; }
      if (user.mustChangePassword) { router.replace("/employee/change-password"); return; }
      const results = await Promise.allSettled([apiRequest("/employees/me"), apiRequest("/employees/team"), apiRequest("/reports/hours"), apiRequest("/leave/requests/pending")]);
      if (cancelled) return;
      const value = (index: number) => results[index].status === "fulfilled" ? results[index].value : null;
      const failures = results.flatMap((result, index) => result.status === "rejected" ? [`${["Profile", "Team", "Hours", "Leave requests"][index]} could not be loaded.`] : []);
      const own = value(0)?.employee;
      if (own) setProfile({ name: own.fullName || "", designation: own.jobTitle || "", id: own.employeeCode || "", email: own.email || user.email || "", phone: own.phone || "", department: own.department || "", manager: own.managerName || "", joiningDate: own.joinDate || "", status: own.status || "" });
      setTeam(value(1)?.employees ?? []); setHours(value(2)?.data ?? []); setLeaves(value(3)?.requests ?? []);
      setError(failures.join(" ")); setLoading(false);
    };
    void load();
    return () => { cancelled = true; };
  }, [router, retry]);

  const reviewLeave = useCallback(async (id: number, decision: "approved" | "rejected") => {
    setWorking(id);
    try {
      const result = await apiRequest(`/leave/requests/${id}/review`, { method: "PATCH", body: JSON.stringify({ decision }) });
      setNotice(result.message || `Request ${decision}.`); setRetry((count) => count + 1);
    } catch (reason) { setNotice(reason instanceof Error ? reason.message : "Request could not be reviewed."); }
    finally { setWorking(null); window.setTimeout(() => setNotice(""), 4000); }
  }, []);

  return <div className={`hr-shell manager-shell${sidebarOpen ? " hr-shell-sidebar-open" : ""}`}><ManagerSidebar onNavigate={() => { if (window.matchMedia("(max-width: 850px)").matches) setSidebarOpen(false); }}/>{sidebarOpen && <button type="button" className="hr-sidebar-backdrop" aria-label="Close navigation" onClick={() => setSidebarOpen(false)}/>}<main className="hr-main"><Topbar employee={profile} onOpenProfile={() => router.push("/employee/profile")} onGoDashboard={() => router.push("/manager/dashboard")} isProfilePage={false} sidebarOpen={sidebarOpen} onToggleSidebar={() => setSidebarOpen((open) => !open)}/>
    <EmployeeDashboard employee={profile} workspaceLabel="Manager workspace"/>
    <div className="manager-dashboard" id="manager-overview"><div className="manager-heading"><div><span className="hr-eyebrow">PEOPLE LEADERSHIP / YOUR TEAM</span><h1>A thoughtful week starts here.</h1><p>Real-time work and leave signals from your direct reports.</p></div><Button variant="outline" size="sm" onClick={() => setRetry((count) => count + 1)} disabled={loading}><RefreshCw size={14}/>Refresh</Button></div>
      {error && <div className="hr-data-errors" role="alert"><span>{error}</span><Button variant="outline" size="sm" onClick={() => setRetry((count) => count + 1)}>Retry</Button></div>}
      {notice && <p className="manager-notice" role="status">{notice}</p>}
      <div className="manager-stats"><Card className="hr-card manager-stat"><UsersRound size={17}/><span>Direct reports</span><strong>{loading ? "—" : team.length}</strong><small>Team members in your scope</small></Card><Card className="hr-card manager-stat"><Clock3 size={17}/><span>Logged hours</span><strong>{loading ? "—" : totalHours.toFixed(1)}<small>h</small></strong><small>Across reported work sessions</small></Card><Card className="hr-card manager-stat"><CalendarClock size={17}/><span>Leave requests</span><strong>{loading ? "—" : leaves.length}</strong><small>Awaiting your review</small></Card></div>
      <div className="manager-content-grid"><Card id="manager-team" className="hr-card"><CardHeader className="hr-section-header"><div><span className="hr-eyebrow">YOUR PEOPLE</span><CardTitle>Team directory</CardTitle><CardDescription>Only direct reports are shown.</CardDescription></div><Badge variant="subtle">{team.length} people</Badge></CardHeader><CardContent className="manager-team-list">{loading ? [0,1,2].map((i)=><Skeleton className="manager-skeleton" key={i}/>) : team.length ? team.map((person)=> <div className="manager-person" key={person.id}><span className="hr-initials">{person.fullName.split(/\s+/).map((part)=>part[0]).slice(0,2).join("")}</span><div><strong>{person.fullName}</strong><small>{person.jobTitle || person.employeeCode || "Team member"}{person.department ? ` · ${person.department}` : ""}</small></div><Badge variant={person.status === "active" ? "active" : "subtle"}>{person.status || "active"}</Badge></div>) : <p className="manager-empty">No direct reports are assigned to your manager profile.</p>}</CardContent></Card>
        <Card id="manager-leave" className="hr-card"><CardHeader className="hr-section-header"><div><span className="hr-eyebrow">REVIEW CENTRE</span><CardTitle>Leave requests</CardTitle><CardDescription>Requests from your direct reports.</CardDescription></div></CardHeader><CardContent className="manager-leave-list">{loading ? [0,1].map((i)=><Skeleton className="manager-skeleton" key={i}/>) : leaves.length ? leaves.map((request)=> <div className="manager-leave-row" key={request.id}><div><strong>{request.employeeName}</strong><span>{request.leaveType} · {request.days} days</span><small>{request.startDate} — {request.endDate}</small></div><div><Button variant="ghost" size="icon" aria-label={`Approve leave for ${request.employeeName}`} disabled={working===request.id} onClick={()=>void reviewLeave(request.id,"approved")}><Check size={15}/></Button><Button variant="ghost" size="icon" aria-label={`Reject leave for ${request.employeeName}`} disabled={working===request.id} onClick={()=>void reviewLeave(request.id,"rejected")}><X size={15}/></Button></div></div>) : <p className="manager-empty">No leave requests need your decision.</p>}</CardContent></Card></div>
      <Card id="manager-hours" className="hr-card manager-hours"><CardHeader className="hr-section-header"><div><span className="hr-eyebrow">WORK RHYTHM</span><CardTitle>Hours by team member</CardTitle><CardDescription>Current monthly hours, returned for your reporting scope.</CardDescription></div></CardHeader><CardContent>{loading ? <Skeleton className="manager-skeleton"/> : <div className="manager-hours-list">{hours.slice(0,8).map((row)=><div key={`${row.employeeId}-${row.month}`}><span>{row.fullName}</span><div><i style={{width:`${Math.min(100,Number(row.workedHours)/1.6)}%`}}/></div><strong>{Number(row.workedHours).toFixed(1)}h</strong></div>)}{!hours.length && <p className="manager-empty">No work sessions are recorded in the selected reporting period.</p>}</div>}</CardContent></Card>
    </div>
  </main></div>;
}
