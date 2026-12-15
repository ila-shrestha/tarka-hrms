"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useEmployeeProfile } from "@/contexts/EmployeeProfileContext";
import EmployeeCreateForm from "./EmployeeCreateForm";

export default function HrEmployeeCreatePage() {
  const { employee } = useEmployeeProfile();
  const [notice, setNotice] = useState("");
  const previewMode = employee.role === "employee";

  return (
    <div className="hr-dashboard-page">
      <header className="hr-page-heading"><div><span className="hr-eyebrow">EMPLOYEE MANAGEMENT</span><p>Create Employee</p></div></header>
      <Card className="hr-card hr-create-employee-card">
        <CardHeader className="hr-section-header"><div><CardTitle>Add an employee</CardTitle><CardDescription>Create an employee account using your organization’s employee record.</CardDescription></div></CardHeader>
        <CardContent className="hr-create-employee-content">
          {previewMode ? <p role="status">Creating employee accounts is available to HR accounts.</p> : <>
            {notice && <p role="status" className="hr-create-success">{notice}</p>}
            <EmployeeCreateForm onCreated={() => {}} onMessage={setNotice}/>
          </>}
        </CardContent>
      </Card>
    </div>
  );
}
