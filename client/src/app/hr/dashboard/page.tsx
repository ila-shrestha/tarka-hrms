"use client";

import { useEffect, useState } from "react";
import HrWorkspaceLayout from "@/components/layout/HrWorkspaceLayout";
import HrDashboard from "@/features/hr/HrDashboard";

export default function HrDashboardPage() {
  const [addEmployeeOpen, setAddEmployeeOpen] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("createEmployee") === "1") {
      setAddEmployeeOpen(true);
    }
  }, []);

  return <HrWorkspaceLayout onAddEmployee={() => setAddEmployeeOpen(true)}>{(employee, previewMode) => <HrDashboard employee={employee} addEmployeeOpen={addEmployeeOpen} onAddEmployeeOpenChange={setAddEmployeeOpen} previewMode={previewMode}/>}</HrWorkspaceLayout>;
}
