"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { DataState, ManagerPage, Panel, dateText, dateTime, label } from "./ManagerUI";
import { useManagerData } from "./useManagerData";
import { useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { readTaskDetails } from "@/lib/taskDetails";
import type { Balance, LiveMember, MemberDetail, Session, Task, TeamMember } from "./types";

export function TeamDirectory() {
  const { data, loading, error, refresh } = useManagerData<{ employees: TeamMember[] }>("/employees/team");
  const tasksData = useManagerData<{ tasks: Task[] }>("/manager/team/tasks");
  const [project, setProject] = useState(""); const [title, setTitle] = useState("");
  const [description, setDescription] = useState(""); const [guidelines, setGuidelines] = useState("");
  const [deadline, setDeadline] = useState(""); const [employeeId, setEmployeeId] = useState("");
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState("");
  async function assign(event: FormEvent) {
    event.preventDefault(); if (!employeeId) return;
    setBusy(true); setMessage("");
    try {
      await apiRequest("/tasks", { method: "POST", body: JSON.stringify({ title, description, guidelines, projectName: project, dueDate: deadline || null, employeeUserIds: [Number(employeeId)] }) });
      setTitle(""); setDescription(""); setGuidelines(""); setDeadline(""); setMessage("Task assigned."); tasksData.refresh();
    } catch (reason) { setMessage(reason instanceof Error ? reason.message : "Task could not be assigned."); }
    finally { setBusy(false); }
  }
  async function remove(task: Task) {
    if (!window.confirm(`Delete “${task.title}”? It will be removed from the employee’s task list.`)) return;
    try { await apiRequest(`/tasks/${task.taskId}`, { method: "DELETE" }); setMessage("Task deleted."); tasksData.refresh(); }
    catch (reason) { setMessage(reason instanceof Error ? reason.message : "Task could not be deleted."); }
  }
  const employees = data?.employees ?? [];
  const assignableEmployees = employees.filter(person => Boolean(person.email) && Number.isInteger(person.userId) && person.status === "active");
  return <ManagerPage title="My Team"><div className="manager-detail-grid">
    <Panel title="Team details"><div className="manager-filters"><label>Team name<input placeholder="Enter team name" /></label><label>Project name<input placeholder="Enter project name" value={project} onChange={e => setProject(e.target.value)} /></label></div></Panel>
    <Panel title="Team members" description="Direct reports and their registered login emails.">
      <DataState loading={loading} error={error} retry={refresh} empty={!employees.length}>{!employees.length ? <p className="manager-empty">No direct reports are linked to your manager account yet. Ask HR or an Org Admin to assign employee records to you.</p> : <div className="manager-record-list">{employees.map(person => <Link className="manager-record" key={person.id} href={`/manager/team/${person.id}`}><div><strong>{person.fullName}</strong><small>{person.email || "No login email on record"}</small></div><Badge variant="subtle">{label(person.status)}</Badge></Link>)}</div>}</DataState>
    </Panel>
    <Panel title="Assign a task" description="Assign work to one of your direct reports.">
      {message && <p role="status">{message}</p>}
      <form className="manager-filters" onSubmit={assign}>
        <label>Project name<input required value={project} onChange={e => setProject(e.target.value)} /></label>
        <label>Task title<input required maxLength={200} value={title} onChange={e => setTitle(e.target.value)} /></label>
        <label>Task description<textarea value={description} onChange={e => setDescription(e.target.value)} /></label>
        <label>Guidelines / Instructions<textarea value={guidelines} onChange={e => setGuidelines(e.target.value)} /></label>
        <label>Deadline<input required type="date" value={deadline} onChange={e => setDeadline(e.target.value)} /></label>
        <label>Assign to<select required value={employeeId} onChange={e => setEmployeeId(e.target.value)}><option value="">Select a team member</option>{assignableEmployees.map(person => <option key={person.userId} value={person.userId}>{person.fullName} · {person.email}</option>)}</select></label>
        {!loading && employees.length > 0 && !assignableEmployees.length && <p>No active team members with registered login emails are available to assign.</p>}
        <Button type="submit" disabled={busy || !assignableEmployees.length}>{busy ? "Assigning…" : "Assign task"}</Button>
      </form>
    </Panel>
    <Panel title="Assigned tasks">
      <DataState loading={tasksData.loading} error={tasksData.error} retry={tasksData.refresh} empty={!tasksData.data?.tasks.length}>
        <div className="manager-record-list">{tasksData.data?.tasks.map(task => { const details = readTaskDetails(task.description); return <div className="manager-record" key={task.assignmentId}><div><strong>{details.projectName ? `${details.projectName} · ` : ""}{task.title}</strong><small>{task.employeeName} ({task.employeeEmail || ""}) · Due {dateText(task.dueDate)} · {label(task.status)}</small></div><Button size="sm" variant="outline" onClick={() => void remove(task)}>Delete</Button></div>; })}</div>
      </DataState>
    </Panel>
  </div></ManagerPage>;
}

export function Balances({ balances }: { balances: Balance[] }) {
  return balances.length ? <div className="manager-record-list">{balances.map((row, index) => <div className="manager-record" key={index}>
    <div><strong>{row.leaveType}</strong><small>{row.fullName} · {row.year}</small></div>
    <span>{row.allocatedDays} allocated · {row.usedDays} used · {row.remainingDays} remaining</span>
  </div>)}</div> : <p className="manager-empty">No leave balances found.</p>;
}

export function MemberDetailPage({ id }: { id: string }) {
  const { data, loading, error, refresh } = useManagerData<MemberDetail>(`/manager/team/${encodeURIComponent(id)}`);
  const history = useManagerData<{ sessions: Session[] }>(`/manager/team/${encodeURIComponent(id)}/attendance`);
  return <ManagerPage title="Employee details">
    <DataState loading={loading} error={error} retry={refresh}>
      {data && <div className="manager-detail-grid">
        <Panel title={data.employee.fullName} description={data.employee.employeeCode}>
          <div className="manager-summary-list">{[["Department", data.employee.department], ["Job title", data.employee.jobTitle], ["Employment status", data.employee.status], ["Attendance", data.attendance?.state]].map(([key, value]) => <div key={key}><span>{key}</span><strong>{value ? label(value) : "—"}</strong></div>)}</div>
        </Panel>
        <Panel title="Task completion"><div className="manager-summary-list">{[["Total", data.tasks.totalTasks], ["To do", data.tasks.todoTasks], ["In progress", data.tasks.inProgressTasks], ["Done", data.tasks.doneTasks]].map(([key, value]) => <div key={key}><span>{key}</span><strong>{value}</strong></div>)}</div></Panel>
        <Panel title="Leave balances"><Balances balances={data.leaveBalances}/></Panel>
        <Panel title="Recent leave requests">{data.recentLeaveRequests.length ? data.recentLeaveRequests.map(request => <div className="manager-record" key={request.id}><div><strong>{request.leaveType}</strong><small>{dateText(request.startDate)} – {dateText(request.endDate)}</small></div><Badge variant="subtle">{request.status}</Badge></div>) : <p className="manager-empty">No recent requests.</p>}</Panel>
      </div>}
    </DataState>
    <Panel title="Attendance history"><DataState loading={history.loading} error={history.error} retry={history.refresh} empty={!history.data?.sessions.length}>
      {history.data?.sessions.map(row => <div className="manager-record" key={row.id}><span>{dateTime(row.startedAt)}</span><span>{dateTime(row.endedAt)}</span><strong>{Number(row.workedHours).toFixed(2)} h</strong></div>)}
    </DataState></Panel>
  </ManagerPage>;
}

export function TeamTasks() {
  const { data, loading, error, refresh } = useManagerData<{ tasks: Task[] }>("/manager/team/tasks");
  const logData = useManagerData<{ dailyLogs: { id: number; logDate: string; submittedAt: string; employeeName: string; entries: { id: string; title: string; description: string; taskStatus: string }[] }[] }>("/manager/team/daily-work-logs");
  const tasks = data?.tasks ?? [];
  const dailyLogs = logData.data?.dailyLogs ?? [];
  return <ManagerPage title="Team tasks"><Panel title="Task assignments" description={`${tasks.filter(t => t.status === "done").length} completed · ${tasks.filter(t => t.status === "in_progress").length} in progress`}>
    <DataState loading={loading} error={error} retry={refresh} empty={!tasks.length}>
      {tasks.map(task => <div className="manager-record" key={task.assignmentId}><div><strong>{task.title}</strong><small>{task.employeeName} · Due {dateText(task.dueDate)}</small></div><Badge variant="subtle">{label(task.status)}</Badge></div>)}
    </DataState>
  </Panel>
  <Panel title="Submitted daily work logs" description="Task entries submitted by your direct reports.">
    <DataState loading={logData.loading} error={logData.error} retry={logData.refresh} empty={!dailyLogs.length}>
      {dailyLogs.map(log => <section className="manager-record-list" key={log.id}><strong>{log.employeeName}</strong><small>Submitted {dateText(log.logDate)}{log.submittedAt ? ` · ${dateTime(log.submittedAt)}` : ""}</small>{log.entries.map(entry => <div className="manager-record" key={`${log.id}-${entry.id}`}><div><strong>{entry.title}</strong><small>{entry.description || "No details provided."}</small></div><Badge variant="subtle">{label(entry.taskStatus)}</Badge></div>)}</section>)}
    </DataState>
  </Panel></ManagerPage>;
}
