import express from 'express';

import {
  createEmployee,
  createManager,
  getEmployees,
  getEmployee,
  getMyProfile,
  getMyTeam,
  updateEmployee,
  deactivateEmployee,
  resetEmployeePassword,
} from './employees.controller.js';

import {
  authenticateToken,
  requirePasswordChangeComplete,
} from '../../middlewares/auth.middleware.js';
import { authorizeRoles } from '../../middlewares/authorize-roles.js';

const router = express.Router();

// All employee routes require authentication and a completed password change.
router.use(authenticateToken, requirePasswordChangeComplete);

// HR Admin: create an employee account.
router.post('/', authorizeRoles('hr_admin'), createEmployee);

// HR Admin: create a manager account (role is fixed by this route).
router.post('/managers', authorizeRoles('hr_admin'), createManager);

// Any authenticated role: view own profile.
router.get('/me', authorizeRoles('hr_admin', 'manager', 'employee'), getMyProfile);

// Manager: view only direct reports.
router.get('/team', authorizeRoles('manager'), getMyTeam);

// HR Admin: view all employees.
router.get('/', authorizeRoles('hr_admin'), getEmployees);

// HR Admin: view, update, or deactivate one employee.
router.get('/:id', authorizeRoles('hr_admin'), getEmployee);
router.patch('/:id', authorizeRoles('hr_admin'), updateEmployee);
router.delete('/:id', authorizeRoles('hr_admin'), deactivateEmployee);
// HR Admin: reset an employee's password.
router.post('/:id/reset-password', authorizeRoles('hr_admin'), resetEmployeePassword);

export default router;
