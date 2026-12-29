import express from 'express';

import {
  authenticateToken,
  requirePasswordChangeComplete,
} from '../../middlewares/auth.middleware.js';
import { authorizeRoles } from '../../middlewares/authorize-roles.js';

import {
  getDashboard,
  getTeamLiveAttendance,
  getTeamAttendanceHistory,
  getTeamLeaveRequests,
  getTeamLeaveBalances,
  getTeamTasks,
  getTeamDailyWorkLogs,
  getTeamMemberDetail,
  getMemberAttendanceHistory,
} from './manager.controller.js';

const router = express.Router();

// Every manager endpoint needs a login, a finished password change, and the manager role.
// Data is always limited to the logged-in manager's direct reports.
router.use(authenticateToken, requirePasswordChangeComplete, authorizeRoles('manager'));

router.get('/dashboard', getDashboard);

// Team-wide views. These fixed paths must stay above /team/:employeeId.
router.get('/team/attendance/live', getTeamLiveAttendance);
router.get('/team/attendance', getTeamAttendanceHistory);
router.get('/team/leave', getTeamLeaveRequests);
router.get('/team/leave-balances', getTeamLeaveBalances);
router.get('/team/tasks', getTeamTasks);
router.get('/team/daily-work-logs', getTeamDailyWorkLogs);

// One team member.
router.get('/team/:employeeId', getTeamMemberDetail);
router.get('/team/:employeeId/attendance', getMemberAttendanceHistory);

export default router;
