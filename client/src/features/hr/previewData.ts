import type { HrDashboardData } from "./types";

/** Synthetic, read-only content used only by the HR Preview workspace. */
export function createHrPreviewData(): HrDashboardData {
  const now = new Date();
  const date = (daysFromNow: number) => {
    const result = new Date(now);
    result.setDate(result.getDate() + daysFromNow);
    return result.toISOString();
  };
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;

  return {
    employees: [
      { id: 1, employeeCode: "SYN-104", fullName: "Avery Morgan", email: "avery@example.test", department: "Product", jobTitle: "Product Designer", joinDate: date(-11), status: "active" },
      { id: 2, employeeCode: "SYN-118", fullName: "Jordan Ellis", email: "jordan@example.test", department: "Engineering", jobTitle: "Frontend Engineer", joinDate: date(-34), status: "active" },
      { id: 3, employeeCode: "SYN-127", fullName: "Riley Chen", email: "riley@example.test", department: "People", jobTitle: "People Partner", joinDate: date(-3), status: "active" },
      { id: 4, employeeCode: "SYN-132", fullName: "Sam Rivera", email: "sam@example.test", department: "Operations", jobTitle: "Operations Lead", joinDate: date(-95), status: "on_leave" },
      { id: 5, employeeCode: "SYN-141", fullName: "Noah Patel", email: "noah@example.test", department: "Engineering", jobTitle: "Software Engineer", joinDate: date(-160), status: "active" },
    ],
    departments: [
      { department: "Engineering", totalEmployees: 18, activeEmployees: 17 },
      { department: "Product", totalEmployees: 9, activeEmployees: 9 },
      { department: "People", totalEmployees: 6, activeEmployees: 6 },
      { department: "Operations", totalEmployees: 11, activeEmployees: 10 },
    ],
    hours: [
      { employeeId: 1, fullName: "Avery Morgan", month, sessions: 16, workedHours: 112.5, breakHours: 6.2 },
      { employeeId: 2, fullName: "Jordan Ellis", month, sessions: 18, workedHours: 128, breakHours: 7.1 },
      { employeeId: 3, fullName: "Riley Chen", month, sessions: 15, workedHours: 104.5, breakHours: 5.5 },
      { employeeId: 4, fullName: "Sam Rivera", month, sessions: 5, workedHours: 32, breakHours: 2 },
      { employeeId: 5, fullName: "Noah Patel", month, sessions: 18, workedHours: 126, breakHours: 6.8 },
    ],
    pendingLeaves: [
      { id: 801, employeeName: "Avery Morgan", leaveType: "Annual leave", startDate: date(8), endDate: date(10), days: 3, reason: "Family trip", status: "pending", createdAt: date(-1) },
      { id: 802, employeeName: "Jordan Ellis", leaveType: "Personal day", startDate: date(5), endDate: date(5), days: 1, reason: "Appointment", status: "pending", createdAt: date(-2) },
    ],
    ratings: [
      { cycleId: 1, cycleName: "Spring review", department: "Engineering", reviewCount: 13, averageRating: 4.1 },
      { cycleId: 1, cycleName: "Spring review", department: "Product", reviewCount: 7, averageRating: 4.3 },
      { cycleId: 1, cycleName: "Spring review", department: "People", reviewCount: 5, averageRating: 4.5 },
      { cycleId: 2, cycleName: "Summer check-in", department: "Engineering", reviewCount: 15, averageRating: 4.3 },
      { cycleId: 2, cycleName: "Summer check-in", department: "Product", reviewCount: 8, averageRating: 4.4 },
      { cycleId: 2, cycleName: "Summer check-in", department: "People", reviewCount: 5, averageRating: 4.6 },
      { cycleId: 3, cycleName: "Autumn review", department: "Engineering", reviewCount: 11, averageRating: 4.4 },
      { cycleId: 3, cycleName: "Autumn review", department: "Product", reviewCount: 7, averageRating: 4.6 },
      { cycleId: 3, cycleName: "Autumn review", department: "People", reviewCount: 4, averageRating: 4.7 },
    ],
    reviews: [
      { id: 91, cycleName: "Autumn review", employeeName: "Avery Morgan", reviewerName: "Taylor", status: "acknowledged" },
      { id: 92, cycleName: "Autumn review", employeeName: "Jordan Ellis", reviewerName: "Taylor", status: "submitted" },
      { id: 93, cycleName: "Autumn review", employeeName: "Riley Chen", reviewerName: "Taylor", status: "draft" },
      { id: 94, cycleName: "Autumn review", employeeName: "Noah Patel", reviewerName: "Taylor", status: "acknowledged" },
    ],
    cycles: [{ id: 3, name: "Autumn review", startDate: date(4), endDate: date(24), status: "open" }],
    attendance: { date: date(0).slice(0, 10), totalActive: 42, present: 36, absent: 6, working: 31, onBreak: 5 },
    taskCompletion: [
      { employeeId: 2, fullName: "Jordan Ellis", totalTasks: 14, doneTasks: 11, inProgressTasks: 2, todoTasks: 1, completionRate: 79 },
      { employeeId: 1, fullName: "Avery Morgan", totalTasks: 10, doneTasks: 8, inProgressTasks: 1, todoTasks: 1, completionRate: 80 },
      { employeeId: 5, fullName: "Noah Patel", totalTasks: 12, doneTasks: 8, inProgressTasks: 3, todoTasks: 1, completionRate: 67 },
    ],
  };
}
