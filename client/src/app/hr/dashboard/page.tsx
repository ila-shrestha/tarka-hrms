"use client";

import { useState } from "react";
import HrWorkspaceLayout from "@/components/layout/HrWorkspaceLayout";
import HrDashboard from "@/features/hr/HrDashboard";

export default function HrDashboardPage() {
  const [addEmployeeOpen, setAddEmployeeOpen] = useState(false);
  return <HrWorkspaceLayout onAddEmployee={() => setAddEmployeeOpen(true)}>{(previewMode) => <HrDashboard addEmployeeOpen={addEmployeeOpen} previewMode={previewMode} onAddEmployeeOpenChange={setAddEmployeeOpen}/>}</HrWorkspaceLayout>;
}
