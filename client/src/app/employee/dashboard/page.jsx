
import EmployeeDashboard from "../../../features/pages/EmployeeDashboard";
import { employee } from "../../../data/employee";

export default function DashboardPage() {
  return <EmployeeDashboard employee={employee} />;
}
