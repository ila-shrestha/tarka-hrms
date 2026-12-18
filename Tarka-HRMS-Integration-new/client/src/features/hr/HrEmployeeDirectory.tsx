"use client";

import { FormEvent, useState } from "react";
import { ArrowUpRight, Plus, Search, UserRoundPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { apiRequest } from "@/lib/api";
import type { EmployeeRecord } from "./types";

const blank = { fullName: "", email: "", employeeCode: "", password: "", department: "", jobTitle: "" };

export default function HrEmployeeDirectory({ employees, loading, open, previewMode = false, onOpenChange, onCreated, onMessage }: {
  employees: EmployeeRecord[]; loading: boolean; open: boolean; previewMode?: boolean; onOpenChange: (open: boolean) => void; onCreated: () => void; onMessage: (message: string, isError?: boolean) => void;
}) {
  const [query, setQuery] = useState("");
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const visibleEmployees = employees.filter((employee) => `${employee.fullName} ${employee.employeeCode} ${employee.department ?? ""} ${employee.jobTitle ?? ""}`.toLowerCase().includes(query.toLowerCase()));

  async function createEmployee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError("");
    try {
      await apiRequest("/employees", { method: "POST", body: JSON.stringify(form) });
      setForm(blank); onOpenChange(false); onCreated(); onMessage("Employee created. Their first sign-in will prompt a password update.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Employee could not be created.");
    } finally { setSaving(false); }
  }

  return (
    <Card id="directory" className="hr-card hr-directory-card">
      <CardHeader className="hr-section-header">
        <div><CardTitle>Employee directory</CardTitle><CardDescription>{previewMode ? "Live employee records require HR access." : "Organization records from the Synergy employee service."}</CardDescription></div>
        <div className="hr-directory-tools"><label className="hr-search"><Search size={15}/><input aria-label="Search employees" placeholder="Find a person" value={query} onChange={(event) => setQuery(event.target.value)} /></label><Button className="hr-add-button" disabled={previewMode} title={previewMode ? "Unavailable in preview" : undefined} onClick={() => onOpenChange(true)}><Plus size={15}/> Add employee</Button></div>
      </CardHeader>
      <CardContent className="hr-directory-content">
        <div className="hr-table-scroll"><table className="hr-people-table"><thead><tr><th>Person</th><th>Department</th><th>Role</th><th>Employment</th><th aria-label="Profile" /></tr></thead><tbody>
          {loading ? Array.from({ length: 4 }, (_, index) => <tr key={index}><td colSpan={5}><Skeleton className="hr-row-skeleton"/></td></tr>) : visibleEmployees.length ? visibleEmployees.slice(0, 7).map((employee) => <tr key={employee.id}><td><div className="hr-table-person"><span className="hr-initials">{employee.fullName.split(/\s+/).map((part) => part[0]).slice(0, 2).join("")}</span><div><strong>{employee.fullName}</strong><small>{employee.employeeCode} · {employee.email || "No login account"}</small></div></div></td><td>{employee.department || <span className="hr-dash">—</span>}</td><td>{employee.jobTitle || <span className="hr-dash">—</span>}</td><td><Badge variant={employee.status === "active" ? "active" : employee.status === "on_leave" ? "secondary" : "subtle"}>{employee.status.replace("_", " ")}</Badge></td><td><span className="hr-profile-arrow" aria-hidden="true"><ArrowUpRight size={15}/></span></td></tr>) : <tr><td colSpan={5}><div className="hr-table-empty"><UserRoundPlus size={20}/><strong>{employees.length ? "No people match that search" : previewMode ? "Employee records unavailable" : "Your directory is ready for its first team member"}</strong><span>{previewMode ? "Sign in with an HR account to view employee records." : "New employee records are saved to your organization."}</span></div></td></tr>}
        </tbody></table></div>
        {!loading && employees.length > 7 && <p className="hr-table-note">Showing 7 of {employees.length} records. Use search to find a person.</p>}
      </CardContent>
      <Dialog open={open} onOpenChange={(next) => { onOpenChange(next); if (!next) setError(""); }}>
        <DialogContent className="hr-dialog-content"><span className="hr-eyebrow">NEW TEAM MEMBER</span><DialogTitle>Add an employee</DialogTitle><DialogDescription>Create an organization employee account. A temporary password is required.</DialogDescription>
          <form onSubmit={createEmployee} className="hr-employee-form">
            {[{ label: "Full name", key: "fullName", type: "text" }, { label: "Work email", key: "email", type: "email" }, { label: "Employee ID", key: "employeeCode", type: "text" }, { label: "Temporary password", key: "password", type: "password" }, { label: "Department", key: "department", type: "text" }, { label: "Job title", key: "jobTitle", type: "text" }].map(({ label, key, type }) => <label key={key}>{label}<input required={!["department", "jobTitle"].includes(key)} type={type} minLength={key === "password" ? 8 : undefined} value={form[key as keyof typeof form]} autoComplete={key === "password" ? "new-password" : undefined} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}/></label>)}
            {error && <p className="hr-form-error" role="alert">{error}</p>}
            <div className="hr-dialog-actions"><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? "Creating…" : "Create employee"}</Button></div>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
