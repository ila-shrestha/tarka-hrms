import express from 'express';

import {
  getAttendanceState,
  startWork,
  startBreak,
  endBreak,
  endWork,
  getAttendanceHistory,
} from './attendance.controller.js';

import {
  authenticateToken,
  requirePasswordChangeComplete,
} from '../../middlewares/auth.middleware.js';

import { authorizeRoles } from '../../middlewares/authorize-roles.js';

const router = express.Router();

// All attendance endpoints require a valid login and completed password change.
router.use(authenticateToken, requirePasswordChangeComplete);

// All organization roles can manage and view their own attendance.
router.use(authorizeRoles('org_admin', 'hr_admin', 'manager', 'employee'));

router.get('/state', getAttendanceState);
router.post('/start', startWork);
router.post('/break/start', startBreak);
router.post('/break/end', endBreak);
router.post('/end', endWork);
router.get('/history', getAttendanceHistory);

export default router;
