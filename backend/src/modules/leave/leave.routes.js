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
import officeAnnouncementRoutes from './office-announcements.routes.js';

const router = express.Router();

router.use(authenticateToken, requirePasswordChangeComplete);

router.use('/announcements', officeAnnouncementRoutes);

const ALL_ORG_ROLES = ['org_admin', 'hr_admin', 'manager', 'employee'];
const LEAVE_REVIEW_ROLES = ['org_admin', 'manager'];

// Leave types.
router.get('/types', authorizeRoles(...ALL_ORG_ROLES), getLeaveTypes);

router.post('/types', authorizeRoles('org_admin', 'hr_admin'), createLeaveType);

// Current employee's balance.
router.get('/balance/me', authorizeRoles(...ALL_ORG_ROLES), getMyLeaveBalance);

// Personal leave requests.
router.post('/requests', authorizeRoles(...ALL_ORG_ROLES), submitLeaveRequest);

router.get('/requests/me', authorizeRoles(...ALL_ORG_ROLES), getMyLeaveRequests);

router.patch('/requests/:id/cancel', authorizeRoles(...ALL_ORG_ROLES), cancelMyLeaveRequest);

// CEO and Managers review personal leave requests according to reporting hierarchy.
router.get('/requests/pending', authorizeRoles(...LEAVE_REVIEW_ROLES), getPendingLeaveRequests);

router.patch('/requests/:id/review', authorizeRoles(...LEAVE_REVIEW_ROLES), reviewLeaveRequest);

// Org Admin and HR Admin organization-wide leave overview.
router.get('/requests', authorizeRoles('org_admin', 'hr_admin'), getOrganizationLeaveRequests);

router.get('/balances', authorizeRoles('org_admin', 'hr_admin'), getOrganizationLeaveBalances);

export default router;
