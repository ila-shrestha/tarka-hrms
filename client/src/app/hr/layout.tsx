import type { ReactNode } from "react";
import { EmployeeProfileProvider } from "@/contexts/EmployeeProfileContext";
import HrWorkspaceLayout from "@/components/layout/HrWorkspaceLayout";

export default function HrLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <EmployeeProfileProvider>
      <HrWorkspaceLayout>{children}</HrWorkspaceLayout>
    </EmployeeProfileProvider>
  );
}
