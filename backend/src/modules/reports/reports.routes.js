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

// Org Admin and HR Admin: organization-wide reports.
router.get('/headcount', authorizeRoles('org_admin', 'hr_admin'), getHeadcountReport);

// HR Admin attendance report.
router.get('/attendance', authorizeRoles('hr_admin'), getAttendanceSummary);

router.get('/ratings', authorizeRoles('org_admin', 'hr_admin'), getRatingReport);

// Org Admin, HR Admin and Manager: operational reports.
router.get('/hours', authorizeRoles('org_admin', 'hr_admin', 'manager'), getMonthlyHoursReport);
router.get('/leaves', authorizeRoles('org_admin', 'hr_admin', 'manager'), getLeaveUsageReport);
router.get('/tasks', authorizeRoles('org_admin', 'hr_admin', 'manager'), getTaskCompletionReport);
router.get('/performance', authorizeRoles('org_admin', 'hr_admin', 'manager'), getPerformanceReport);

export default router;