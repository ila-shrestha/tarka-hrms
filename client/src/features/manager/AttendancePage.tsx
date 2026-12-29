"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DataState, ManagerPage, Panel, dateTime, label } from "./ManagerUI";
import { useManagerData } from "./useManagerData";
import type { LiveMember, Session } from "./types";

export default function TeamAttendancePage() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const query = new URLSearchParams();
  if (from) query.set("from", from);
  if (to) query.set("to", to);
  const live = useManagerData<{ members: LiveMember[]; summary: { working: number; onBreak: number; notStarted: number } }>("/manager/team/attendance/live", 30000);
  const history = useManagerData<{ sessions: Session[] }>(`/manager/team/attendance${query.size ? "?" + query : ""}`);
  return <ManagerPage title="Team attendance">
    <Panel title="Live attendance" description="Current work status for active direct reports.">
      <DataState loading={live.loading} error={live.error} retry={live.refresh} empty={!live.data?.members.length}>
        {live.data?.members.map(person => <div className="manager-record" key={person.employeeId}><div><strong>{person.fullName}</strong><small>{person.department || person.employeeCode} · {Number(person.workedHours ?? 0).toFixed(2)} productive hours today</small></div><div><Badge variant={person.state === "working" ? "active" : "subtle"}>{label(person.state)}</Badge>{person.sessionStartedAt && <small>Started {dateTime(person.sessionStartedAt)}</small>}{person.breakStartedAt && <small>Break since {dateTime(person.breakStartedAt)}</small>}</div></div>)}
      </DataState>
    </Panel>
    <Panel title="Attendance history">
      <div className="manager-filters"><label>From <input type="date" value={from} max={to || undefined} onChange={e => setFrom(e.target.value)}/></label><label>To <input type="date" value={to} min={from || undefined} onChange={e => setTo(e.target.value)}/></label><Button variant="outline" size="sm" onClick={() => { setFrom(""); setTo(""); }}>Clear</Button></div>
      <DataState loading={history.loading} error={history.error} retry={history.refresh} empty={!history.data?.sessions.length}>
        {history.data?.sessions.map(row => <div className="manager-record" key={row.id}><div><strong>{row.fullName}</strong><small>{dateTime(row.startedAt)} – {dateTime(row.endedAt)} · {Number(row.breakHours ?? 0).toFixed(2)} break hours</small></div><strong>{Number(row.workedHours ?? 0).toFixed(2)} productive h</strong></div>)}
      </DataState>
    </Panel>
  </ManagerPage>;
}
