import { Router } from 'express';
import {
  authenticateToken,
  requirePasswordChangeComplete,
} from '../../middlewares/auth.middleware.js';
import { authorizeRoles } from '../../middlewares/authorize-roles.js';

import {
  getHeadcountReport,
  getAttendanceSummary,
  getMonthlyHoursReport,
  getLeaveUsageReport,
  getTaskCompletionReport,
  getPerformanceReport,
  getRatingReport,
} from './reports.controller.js';

const router = Router();

router.use(authenticateToken, requirePasswordChangeComplete);
// HR Admin only
router.get('/headcount', authorizeRoles('hr_admin'), getHeadcountReport);
router.get('/attendance', authorizeRoles('hr_admin'), getAttendanceSummary);

router.get('/ratings', authorizeRoles('hr_admin'), getRatingReport);

// HR Admin and Manager
router.get('/hours', authorizeRoles('hr_admin', 'manager'), getMonthlyHoursReport);

router.get('/leaves', authorizeRoles('hr_admin', 'manager'), getLeaveUsageReport);

router.get('/tasks', authorizeRoles('hr_admin', 'manager'), getTaskCompletionReport);

router.get('/performance', authorizeRoles('hr_admin', 'manager'), getPerformanceReport);

export default router;
