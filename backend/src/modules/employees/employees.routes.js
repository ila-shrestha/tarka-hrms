import express from 'express';

import {
  createEmployee,
  createManager,
  createHrAdmin,
  getEmployees,
  getEmployee,
  getMyProfile,
  getMyTeam,
  updateEmployee,
  deactivateEmployee,
} from './employees.controller.js';

import {
  authenticateToken,
  requirePasswordChangeComplete,
} from '../../middlewares/auth.middleware.js';
import { authorizeRoles } from '../../middlewares/authorize-roles.js';

const router = express.Router();

// All employee routes require authentication and a completed password change.
router.use(authenticateToken, requirePasswordChangeComplete);

// Org Admin and HR Admin can create employees.
router.post('/', authorizeRoles('org_admin', 'hr_admin'), createEmployee);

// Org Admin and HR Admin can create managers.
router.post('/managers', authorizeRoles('org_admin', 'hr_admin'), createManager);

// Only Org Admin can create additional HR Admins.
router.post('/hr-admins', authorizeRoles('org_admin'), createHrAdmin);

// All organization roles can view their own employee profile.
router.get(
  '/me',
  authorizeRoles('org_admin', 'hr_admin', 'manager', 'employee'),
  getMyProfile
);

// Managers can view their direct reports.
router.get('/team', authorizeRoles('manager'), getMyTeam);

// Org Admin and HR Admin can view and manage employees in their organization.
router.get('/', authorizeRoles('org_admin', 'hr_admin'), getEmployees);
router.get('/:id', authorizeRoles('org_admin', 'hr_admin'), getEmployee);
router.patch('/:id', authorizeRoles('org_admin', 'hr_admin'), updateEmployee);
router.delete('/:id', authorizeRoles('org_admin', 'hr_admin'), deactivateEmployee);

export default router;
