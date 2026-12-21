import "@/features/manager/manager.css";
import type { ReactNode } from "react";
import { EmployeeProfileProvider } from "@/contexts/EmployeeProfileContext";
import ManagerWorkspaceLayout from "@/components/layout/ManagerWorkspaceLayout";

export default function ManagerLayout({ children }: { children: ReactNode }) {
  return <EmployeeProfileProvider><ManagerWorkspaceLayout>{children}</ManagerWorkspaceLayout></EmployeeProfileProvider>;
}
