import * as managerService from './manager.service.js';

const handle = (action, key, status = 200) => async (req, res) => {
  try {
    const result = await action(req);

    // Arrays also report a count, matching the leave and attendance APIs.
    if (Array.isArray(result)) {
      return res.status(status).json({ count: result.length, [key]: result });
    }

    return res.status(status).json(key ? { [key]: result } : result);
  } catch (error) {
    console.error('Manager API Error:', error);

    return res.status(error.status || 500).json({
      message: error.status ? error.message : 'Internal server error',
    });
  }
};

const ctx = (req) => [req.user.organizationId, req.user.userId];

const memberId = (req) => {
  const id = Number(req.params.employeeId);

  if (!Number.isInteger(id) || id < 1) {
    throw { status: 400, message: 'Invalid employee ID' };
  }

  return id;
};

// GET /api/manager/dashboard
export const getDashboard = handle((req) => managerService.getDashboard(...ctx(req)), 'dashboard');

// GET /api/manager/team/attendance/live
export const getTeamLiveAttendance = handle(
  (req) => managerService.getTeamLiveAttendance(...ctx(req), req.query),
  null
);

// GET /api/manager/team/attendance
export const getTeamAttendanceHistory = handle(
  (req) => managerService.getTeamAttendanceHistory(...ctx(req), req.query),
  'sessions'
);

// GET /api/manager/team/leave
export const getTeamLeaveRequests = handle(
  (req) => managerService.getTeamLeaveRequests(...ctx(req), req.query),
  'requests'
);

// GET /api/manager/team/leave-balances
export const getTeamLeaveBalances = handle(
  (req) => managerService.getTeamLeaveBalances(...ctx(req), req.query),
  null
);

// GET /api/manager/team/tasks
export const getTeamTasks = handle(
  (req) => managerService.getTeamTasks(...ctx(req), req.query),
  'tasks'
);

export const getTeamDailyWorkLogs = handle(
  (req) => managerService.getTeamDailyWorkLogs(...ctx(req)),
  'dailyLogs'
);

// GET /api/manager/team/:employeeId
export const getTeamMemberDetail = handle(
  (req) => managerService.getTeamMemberDetail(...ctx(req), memberId(req)),
  null
);

// GET /api/manager/team/:employeeId/attendance
export const getMemberAttendanceHistory = handle(
  (req) => managerService.getMemberAttendanceHistory(...ctx(req), memberId(req), req.query),
  'sessions'
);
