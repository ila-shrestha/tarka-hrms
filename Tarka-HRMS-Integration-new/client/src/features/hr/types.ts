export interface EmployeeRecord {
  id: number;
  employeeCode: string;
  fullName: string;
  email: string | null;
  department: string | null;
  jobTitle: string | null;
  joinDate: string | null;
  status: "active" | "on_leave" | "inactive";
}

export interface DepartmentHeadcount {
  department: string | null;
  totalEmployees: number;
  activeEmployees: number;
}

export interface MonthlyHours {
  employeeId: number;
  fullName: string;
  month: string;
  sessions: number;
  workedHours: number;
  breakHours: number;
}

export interface LeaveRequest {
  id: number;
  employeeName: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  days: number;
  reason: string | null;
  status: string;
  createdAt?: string;
}

export interface DepartmentRating {
  cycleId: number;
  cycleName: string;
  department: string | null;
  reviewCount: number;
  averageRating: number | null;
}

export interface PerformanceReview {
  id: number;
  cycleName: string;
  employeeName: string;
  reviewerName: string;
  status: "draft" | "submitted" | "acknowledged";
}

export interface AttendanceSummary {
  date: string;
  totalActive: number;
  present: number;
  absent: number;
  working: number;
  onBreak: number;
}

export interface TaskCompletion {
  employeeId: number;
  fullName: string;
  totalTasks: number;
  doneTasks: number;
  inProgressTasks: number;
  todoTasks: number;
  completionRate: number;
}

export interface ReviewCycle {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
  status: "open" | "closed";
}

export interface HrDashboardData {
  employees: EmployeeRecord[];
  departments: DepartmentHeadcount[];
  hours: MonthlyHours[];
  pendingLeaves: LeaveRequest[];
  ratings: DepartmentRating[];
  reviews: PerformanceReview[];
  cycles: ReviewCycle[];
  attendance: AttendanceSummary | null;
  taskCompletion: TaskCompletion[];
}

export type HrSection = keyof HrDashboardData;
