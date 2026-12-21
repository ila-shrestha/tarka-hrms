"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { DataState, ManagerPage, Panel, dateText, dateTime, label } from "./ManagerUI";
import { useManagerData } from "./useManagerData";
import type { Balance, LiveMember, MemberDetail, Session, Task, TeamMember } from "./types";

export function TeamDirectory() {
  const { data, loading, error, refresh } = useManagerData<{ employees: TeamMember[] }>("/employees/team");
  return <ManagerPage title="My Team"><Panel title="Direct reports" description="Employees assigned to your reporting line.">
    <DataState loading={loading} error={error} retry={refresh} empty={!data?.employees.length}>
      <div className="manager-record-list">{data?.employees.map(person => <Link className="manager-record" key={person.id} href={`/manager/team/${person.id}`}>
        <div><strong>{person.fullName}</strong><small>{[person.jobTitle, person.department].filter(Boolean).join(" · ") || person.employeeCode}</small></div>
        <Badge variant="subtle">{label(person.status)}</Badge>
      </Link>)}</div>
    </DataState>
  </Panel></ManagerPage>;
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
  const tasks = data?.tasks ?? [];
  return <ManagerPage title="Team tasks"><Panel title="Task assignments" description={`${tasks.filter(t => t.status === "done").length} completed · ${tasks.filter(t => t.status === "in_progress").length} in progress`}>
    <DataState loading={loading} error={error} retry={refresh} empty={!tasks.length}>
      {tasks.map(task => <div className="manager-record" key={task.assignmentId}><div><strong>{task.title}</strong><small>{task.employeeName} · Due {dateText(task.dueDate)}</small></div><Badge variant="subtle">{label(task.status)}</Badge></div>)}
    </DataState>
  </Panel></ManagerPage>;
}