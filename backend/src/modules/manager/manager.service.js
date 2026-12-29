import * as managerQueries from './manager.queries.js';
import * as employeeQueries from '../employees/employees.queries.js';
import * as attendanceQueries from '../attendance/attendance.queries.js';
import * as leaveQueries from '../leave/leave.queries.js';
import * as reportsQueries from '../reports/reports.queries.js';
import * as notificationQueries from '../notifications/notifications.queries.js';

const fail = (status, message) => {
  throw { status, message };
};

const LEAVE_STATUSES = ['pending', 'approved', 'rejected', 'cancelled'];
const TASK_STATUSES = ['todo', 'in_progress', 'done'];

const isValidDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  // Rejects impossible dates such as 2026-02-30 or 2026-13-45.
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

// The logged-in manager's own employee profile.
const getManager = async (orgId, userId) => {
  const manager = await employeeQueries.getEmployeeByUserId(orgId, userId);

  if (!manager) {
    fail(404, 'Manager employee profile not found');
  }

  return manager;
};

// One direct report. Anyone else (other team, other org, missing) is "not found",
// so a manager cannot tell whether a stranger's ID exists.
const getTeamMember = async (orgId, manager, employeeId) => {
  const member = await employeeQueries.getEmployeeById(orgId, employeeId);

  if (!member || member.managerId !== manager.id) {
    fail(404, 'Team member not found');
  }

  return member;
};

const parseOptionalEmployeeId = (value) => {
  if (value === undefined) return null;

  const id = Number(value);

  if (!Number.isInteger(id) || id < 1) {
    fail(400, 'employeeId must be a positive integer');
  }

  return id;
};

const validateDateRange = ({ from, to }) => {
  if (from !== undefined && !isValidDate(from)) {
    fail(400, 'from must be a date in YYYY-MM-DD format');
  }

  if (to !== undefined && !isValidDate(to)) {
    fail(400, 'to must be a date in YYYY-MM-DD format');
  }

  if (from && to && from > to) {
    fail(400, 'from must not be later than to');
  }
};

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------
export const getDashboard = async (orgId, userId) => {
  const manager = await getManager(orgId, userId);

  const [team, live, pendingLeave, onLeaveToday, tasks, unread] = await Promise.all([
    managerQueries.countTeamByStatus(orgId, manager.id),
    managerQueries.listTeamLiveAttendance(orgId, manager.id),
    leaveQueries.listPendingLeaveRequests(orgId, {
      managerId: manager.id,
      reviewerRole: 'manager',
    }),
    managerQueries.listTeamLeaveRequests(orgId, manager.id, {
      status: 'approved',
      activeToday: true,
    }),
    managerQueries.listTeamTaskAssignments(orgId, manager.id),
    notificationQueries.getUnreadCount(orgId, userId),
  ]);

  const countState = (state) => live.filter((member) => member.state === state).length;

  const countTasks = (status) => tasks.filter((task) => task.status === status).length;

  return {
    manager: {
      id: manager.id,
      fullName: manager.fullName,
    },
    team: {
      total: team.total,
      active: team.active,
      onLeave: team.onLeave,
      inactive: team.inactive,
    },
    attendanceToday: {
      working: countState('working'),
      onBreak: countState('on_break'),
      notStarted: countState('idle'),
    },
    leave: {
      pendingRequests: pendingLeave.length,
      onLeaveToday: new Set(onLeaveToday.map((request) => request.employee_id)).size,
    },
    tasks: {
      todo: countTasks('todo'),
      inProgress: countTasks('in_progress'),
      done: countTasks('done'),
      overdue: tasks.filter((task) => task.isOverdue).length,
    },
    unreadNotifications: unread,
  };
};

// ---------------------------------------------------------------------------
// Team member detail
// ---------------------------------------------------------------------------
export const getTeamMemberDetail = async (orgId, userId, employeeId) => {
  const manager = await getManager(orgId, userId);
  const member = await getTeamMember(orgId, manager, employeeId);
  const year = new Date().getFullYear();

  const [attendance, taskSummary, leaveBalances, recentLeave] = await Promise.all([
    attendanceQueries.getAttendanceState(orgId, member.id),
    reportsQueries.taskCompletionByEmployee(orgId, [member.id]),
    reportsQueries.leaveUsage(orgId, {
      year,
      employeeIds: [member.id],
    }),
    leaveQueries.listLeaveRequestsForEmployee(orgId, member.id),
  ]);

  return {
    employee: member,
    attendance,
    tasks: taskSummary[0] ?? {
      employeeId: member.id,
      fullName: member.fullName,
      totalTasks: 0,
      doneTasks: 0,
      inProgressTasks: 0,
      todoTasks: 0,
      completionRate: null,
    },
    leaveBalances,
    recentLeaveRequests: recentLeave.slice(0, 5),
  };
};

// ---------------------------------------------------------------------------
// Attendance
// ---------------------------------------------------------------------------
export const getTeamLiveAttendance = async (orgId, userId, { date } = {}) => {
  if (date !== undefined && !isValidDate(date)) {
    fail(400, 'date must be in YYYY-MM-DD format');
  }

  const manager = await getManager(orgId, userId);
  const members = await managerQueries.listTeamLiveAttendance(orgId, manager.id, date ?? null);

  return {
    date: date ?? (await managerQueries.getToday()),
    summary: {
      working: members.filter((m) => m.state === 'working').length,
      onBreak: members.filter((m) => m.state === 'on_break').length,
      notStarted: members.filter((m) => m.state === 'idle').length,
    },
    members,
  };
};

export const getTeamAttendanceHistory = async (orgId, userId, filters = {}) => {
  validateDateRange(filters);

  let limit = 100;

  if (filters.limit !== undefined) {
    limit = Number(filters.limit);

    if (!Number.isInteger(limit) || limit < 1 || limit > 500) {
      fail(400, 'limit must be an integer between 1 and 500');
    }
  }

  const employeeId = parseOptionalEmployeeId(filters.employeeId);
  const manager = await getManager(orgId, userId);

  if (employeeId !== null) {
    await getTeamMember(orgId, manager, employeeId);
  }

  // "to" is inclusive for the caller, so query up to the start of the following day.
  const toExclusive = filters.to
    ? new Date(new Date(`${filters.to}T00:00:00Z`).getTime() + 86400000).toISOString().slice(0, 10)
    : null;

  return managerQueries.listTeamSessions(orgId, manager.id, {
    employeeId,
    from: filters.from ?? null,
    to: toExclusive,
    limit,
  });
};

export const getMemberAttendanceHistory = (orgId, userId, employeeId, filters = {}) =>
  getTeamAttendanceHistory(orgId, userId, {
    ...filters,
    employeeId,
  });

// ---------------------------------------------------------------------------
// Leave
// ---------------------------------------------------------------------------
export const getTeamLeaveRequests = async (orgId, userId, filters = {}) => {
  if (filters.status !== undefined && !LEAVE_STATUSES.includes(filters.status)) {
    fail(400, 'status must be pending, approved, rejected, or cancelled');
  }

  validateDateRange(filters);

  const employeeId = parseOptionalEmployeeId(filters.employeeId);
  const manager = await getManager(orgId, userId);

  // Validate that the requested employee belongs to this manager.
  if (employeeId !== null) {
    await getTeamMember(orgId, manager, employeeId);
  }

  return managerQueries.listTeamLeaveRequests(orgId, manager.id, {
    status: filters.status ?? null,
    employeeId,
    from: filters.from ?? null,
    to: filters.to ?? null,
  });
};

export const getTeamLeaveBalances = async (orgId, userId, { year } = {}) => {
  const parsedYear = year === undefined ? new Date().getFullYear() : Number(year);

  if (!Number.isInteger(parsedYear) || parsedYear < 2000 || parsedYear > 2100) {
    fail(400, 'year must be a valid year');
  }

  const manager = await getManager(orgId, userId);
  const team = await employeeQueries.listDirectReports(orgId, manager.id);

  const balances = await reportsQueries.leaveUsage(orgId, {
    year: parsedYear,
    employeeIds: team.map((member) => member.id),
  });

  return {
    year: parsedYear,
    balances,
  };
};

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------
export const getTeamTasks = async (orgId, userId, filters = {}) => {
  if (filters.status !== undefined && !TASK_STATUSES.includes(filters.status)) {
    fail(400, 'status must be todo, in_progress, or done');
  }

  let overdue = null;

  if (filters.overdue !== undefined) {
    if (!['true', 'false'].includes(filters.overdue)) {
      fail(400, 'overdue must be true or false');
    }

    overdue = filters.overdue === 'true';
  }

  const employeeId = parseOptionalEmployeeId(filters.employeeId);
  const manager = await getManager(orgId, userId);

  // Validate that the requested employee belongs to this manager.
  if (employeeId !== null) {
    await getTeamMember(orgId, manager, employeeId);
  }

  return managerQueries.listTeamTaskAssignments(orgId, manager.id, {
    status: filters.status ?? null,
    employeeId,
    overdue,
  });
};

export const getTeamDailyWorkLogs = async (orgId, userId) => {
  const manager = await getManager(orgId, userId);
  return managerQueries.listTeamDailyWorkLogs(orgId, manager.id);
};
