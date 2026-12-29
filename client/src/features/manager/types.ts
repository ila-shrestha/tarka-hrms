export type TeamMember = {
  id: number; userId?: number | null; fullName: string; employeeCode: string; email?: string | null; department: string | null;
  jobTitle: string | null; status: string; email?: string | null; joinDate?: string | null;
};
export type LiveMember = {
  employeeId: number; fullName: string; employeeCode: string; department: string | null;
  jobTitle: string | null; employeeStatus: string; state: "working" | "on_break" | "idle";
  sessionStartedAt: string | null; breakStartedAt: string | null; workedHours: number;
};
export type Session = {
  id: number; employeeId: number; fullName: string; startedAt: string; endedAt: string | null;
  isOpen: boolean; workedHours: number; breakHours: number;
};
export type LeaveRequest = {
  id: number; employeeId: number; employeeName?: string; leaveType: string;
  startDate: string; endDate: string; days: number; reason?: string | null; status: string;
};
export type Balance = {
  employeeId: number; fullName: string; leaveType: string; year: number;
  allocatedDays: number; usedDays: number; remainingDays: number; pendingDays: number;
};
export type Task = {
  assignmentId: number; taskId: number; employeeId: number; employeeName: string; employeeEmail?: string | null; title: string;
  projectName?: string | null; guidelines?: string | null; description?: string | null; priority: string; dueDate: string | null; status: string; isOverdue: boolean;
};
export type TaskSummary = {
  totalTasks: number; doneTasks: number; inProgressTasks: number; todoTasks: number; completionRate: number | null;
};
export type MemberDetail = {
  employee: TeamMember; attendance: { state: string; startedAt?: string | null };
  tasks: TaskSummary; leaveBalances: Balance[]; recentLeaveRequests: LeaveRequest[];
};
export type Overview = {
  manager: { id: number; fullName: string };
  team: { total: number; active: number; onLeave: number; inactive: number };
  attendanceToday: { working: number; onBreak: number; notStarted: number };
  leave: { pendingRequests: number; onLeaveToday: number };
  tasks: { todo: number; inProgress: number; done: number; overdue: number };
  unreadNotifications: number;
};
