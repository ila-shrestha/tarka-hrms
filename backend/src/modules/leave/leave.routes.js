import express from 'express';

import {
  getLeaveTypes,
  createLeaveType,
  getMyLeaveBalance,
  submitLeaveRequest,
  getMyLeaveRequests,
  cancelMyLeaveRequest,
  getPendingLeaveRequests,
  reviewLeaveRequest,
  getOrganizationLeaveRequests,
  getOrganizationLeaveBalances,
} from './leave.controller.js';

import {
  authenticateToken,
  requirePasswordChangeComplete,
} from '../../middlewares/auth.middleware.js';

import { authorizeRoles } from '../../middlewares/authorize-roles.js';

const router = express.Router();

router.use(authenticateToken, requirePasswordChangeComplete);

// Leave types.
router.get('/types', authorizeRoles('hr_admin', 'manager', 'employee'), getLeaveTypes);

router.post('/types', authorizeRoles('hr_admin'), createLeaveType);

// Current employee's balance.
router.get('/balance/me', authorizeRoles('hr_admin', 'manager', 'employee'), getMyLeaveBalance);

// All roles can manage their own leave requests.
router.post('/requests', authorizeRoles('employee', 'manager', 'hr_admin'), submitLeaveRequest);

router.get('/requests/me', authorizeRoles('employee', 'manager', 'hr_admin'), getMyLeaveRequests);

router.patch(
  '/requests/:id/cancel',
  authorizeRoles('employee', 'manager', 'hr_admin'),
  cancelMyLeaveRequest
);

// Manager and HR Admin review.
router.get('/requests/pending', authorizeRoles('manager', 'hr_admin'), getPendingLeaveRequests);

router.patch('/requests/:id/review', authorizeRoles('manager', 'hr_admin'), reviewLeaveRequest);

// HR Admin organization-wide leave overview.
router.get('/requests', authorizeRoles('hr_admin'), getOrganizationLeaveRequests);

router.get('/balances', authorizeRoles('hr_admin'), getOrganizationLeaveBalances);

export default router;
