"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { apiRequest } from "@/lib/api";
import { Balances } from "./TeamPages";
import { DataState, ManagerPage, Panel, dateText } from "./ManagerUI";
import { useManagerData } from "./useManagerData";
import type { Balance, LeaveRequest, TeamMember } from "./types";

export default function TeamLeavePage() {
  const [status, setStatus] = useState("pending");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const requests = useManagerData<{ requests: LeaveRequest[] }>("/manager/team/leave" + (status ? "?status=" + status : ""));
  const balances = useManagerData<{ year: number; balances: Balance[] }>("/manager/team/leave-balances?year=" + year);
  const team = useManagerData<{ employees: (TeamMember & { role: string | null })[] }>("/employees/team");
  const [working, setWorking] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  async function review(id: number, decision: "approved" | "rejected") {
    setWorking(id); setMessage("");
    try {
      const result = await apiRequest(`/leave/requests/${id}/review`, { method: "PATCH", body: JSON.stringify({ decision }) });
      setMessage(result.message || "Request reviewed."); requests.refresh(); balances.refresh();
    } catch (reason) { setMessage(reason instanceof Error ? reason.message : "Request could not be reviewed."); }
    finally { setWorking(null); }
  }
  return <ManagerPage title="Leave management">
    {message && <p role="status" className="manager-notice">{message}</p>}
    {team.error && <div role="alert" className="manager-notice">Could not confirm review eligibility. <Button variant="outline" size="sm" onClick={team.refresh}>Retry</Button></div>}
    <Panel title="Team leave requests" description="Review requests from your direct reports.">
      <div className="manager-filters"><label>Status <select value={status} onChange={e => setStatus(e.target.value)}>
        <option value="">All</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="cancelled">Cancelled</option>
      </select></label></div>
      <DataState loading={requests.loading} error={requests.error} retry={requests.refresh} empty={!requests.data?.requests.length}>
        {requests.data?.requests.map(request => <div className="manager-record" key={request.id}>
          <div><strong>{request.employeeName}</strong><small>{request.leaveType} · {request.days} days · {dateText(request.startDate)} – {dateText(request.endDate)}</small>{request.reason && <small>{request.reason}</small>}</div>
          <div className="manager-actions"><Badge variant="subtle">{request.status}</Badge>
            {request.status === "pending" && team.data?.employees.some(person => person.id === request.employeeId && person.role === "employee") && <><Button size="sm" variant="outline" disabled={working === request.id} onClick={() => void review(request.id, "approved")}>Approve</Button>
            <Button size="sm" variant="ghost" disabled={working === request.id} onClick={() => void review(request.id, "rejected")}>Reject</Button></>}
          </div>
        </div>)}
      </DataState>
    </Panel>
    <Panel title="Leave balances">
      <div className="manager-filters"><label>Year <input type="number" min="2000" max="2100" value={year} onChange={e => { if (/^\d{4}$/.test(e.target.value) && +e.target.value >= 2000 && +e.target.value <= 2100) setYear(e.target.value); }}/></label></div>
      <DataState loading={balances.loading} error={balances.error} retry={balances.refresh}><Balances balances={balances.data?.balances ?? []}/></DataState>
    </Panel>
  </ManagerPage>;
}