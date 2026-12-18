"use client";

import { useState } from "react";
import { ArrowUpRight, Plus, Search, UserRoundPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import EmployeeCreateForm from "./EmployeeCreateForm";
import type { EmployeeRecord } from "./types";


export default function HrEmployeeDirectory({ employees, loading, open, previewMode = false, onOpenChange, onCreated, onMessage }: {
  employees: EmployeeRecord[]; loading: boolean; open: boolean; previewMode?: boolean; onOpenChange: (open: boolean) => void; onCreated: () => void; onMessage: (message: string, isError?: boolean) => void;
}) {
  const [query, setQuery] = useState("");
  const visibleEmployees = employees.filter((employee) => `${employee.fullName} ${employee.employeeCode} ${employee.department ?? ""} ${employee.jobTitle ?? ""}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <Card id="directory" className="hr-card hr-directory-card">
      <CardHeader className="hr-section-header">
        <div><CardTitle>Employee directory</CardTitle><CardDescription>{previewMode ? "Live employee records require HR access." : "Organization records from the Karyomi employee service."}</CardDescription></div>
        <div className="hr-directory-tools"><label className="hr-search"><Search size={15}/><input aria-label="Search employees" placeholder="Find a person" value={query} onChange={(event) => setQuery(event.target.value)} /></label><Button className="hr-add-button" disabled={previewMode} title={previewMode ? "Unavailable in preview" : undefined} onClick={() => onOpenChange(true)}><Plus size={15}/> Add employee</Button></div>
      </CardHeader>
      <CardContent className="hr-directory-content">
        <div className="hr-table-scroll"><table className="hr-people-table"><thead><tr><th>Person</th><th>Department</th><th>Role</th><th>Employment</th><th aria-label="Profile" /></tr></thead><tbody>
          {loading ? Array.from({ length: 4 }, (_, index) => <tr key={index}><td colSpan={5}><Skeleton className="hr-row-skeleton"/></td></tr>) : visibleEmployees.length ? visibleEmployees.slice(0, 7).map((employee) => <tr key={employee.id}><td><div className="hr-table-person"><span className="hr-initials">{employee.fullName.split(/\s+/).map((part) => part[0]).slice(0, 2).join("")}</span><div><strong>{employee.fullName}</strong><small>{employee.employeeCode} · {employee.email || "No login account"}</small></div></div></td><td>{employee.department || <span className="hr-dash">—</span>}</td><td>{employee.jobTitle || <span className="hr-dash">—</span>}</td><td><Badge variant={employee.status === "active" ? "active" : employee.status === "on_leave" ? "secondary" : "subtle"}>{employee.status.replace("_", " ")}</Badge></td><td><span className="hr-profile-arrow" aria-hidden="true"><ArrowUpRight size={15}/></span></td></tr>) : <tr><td colSpan={5}><div className="hr-table-empty"><UserRoundPlus size={20}/><strong>{employees.length ? "No people match that search" : previewMode ? "Employee records unavailable" : "Your directory is ready for its first team member"}</strong><span>{previewMode ? "Sign in with an HR account to view employee records." : "New employee records are saved to your organization."}</span></div></td></tr>}
        </tbody></table></div>
        {!loading && employees.length > 7 && <p className="hr-table-note">Showing 7 of {employees.length} records. Use search to find a person.</p>}
      </CardContent>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="hr-dialog-content"><span className="hr-eyebrow">NEW TEAM MEMBER</span><DialogTitle>Add an employee</DialogTitle><DialogDescription>Create an organization employee account. A temporary password is required.</DialogDescription>
          <EmployeeCreateForm onCreated={() => { onOpenChange(false); onCreated(); }} onMessage={onMessage} onCancel={() => onOpenChange(false)}/>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
