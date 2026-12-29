import express from 'express';

import {
  createTask,
  getMyTasks,
  getTaskProgress,
  getTaskAssignees,
  editTask,
  addTaskAssignments,
  updateMyTaskStatus,
  getAssignmentStatusHistory,
  deleteTask,
} from './tasks.controller.js';

import {
  authenticateToken,
  requirePasswordChangeComplete,
} from '../../middlewares/auth.middleware.js';

import { authorizeRoles } from '../../middlewares/authorize-roles.js';

const router = express.Router();

router.use(authenticateToken, requirePasswordChangeComplete);

const ALL_ORG_ROLES = ['org_admin', 'hr_admin', 'manager', 'employee'];
const TASK_MANAGEMENT_ROLES = ['org_admin', 'hr_admin', 'manager'];

// All organization roles: personal assignments and status updates.
router.get('/mine', authorizeRoles(...ALL_ORG_ROLES), getMyTasks);

router.patch(
  '/assignments/:assignmentId/status',
  authorizeRoles(...ALL_ORG_ROLES),
  updateMyTaskStatus
);

// Org Admin, HR Admin and Manager: task management and progress.
router.post('/', authorizeRoles(...TASK_MANAGEMENT_ROLES), createTask);
router.get('/progress', authorizeRoles(...TASK_MANAGEMENT_ROLES), getTaskProgress);

router.patch(
  '/assignments/:assignmentId/status',
  authorizeRoles(...ALL_ORG_ROLES),
  updateMyTaskStatus
);

// Org Admin, HR Admin and Manager: task management and progress.
router.post('/', authorizeRoles(...TASK_MANAGEMENT_ROLES), createTask);

router.get('/progress', authorizeRoles(...TASK_MANAGEMENT_ROLES), getTaskProgress);

router.get('/:taskId/assignees', authorizeRoles(...TASK_MANAGEMENT_ROLES), getTaskAssignees);

router.patch('/:taskId', authorizeRoles(...TASK_MANAGEMENT_ROLES), editTask);
router.delete('/:taskId', authorizeRoles(...TASK_MANAGEMENT_ROLES), deleteTask);

router.post(
  '/:taskId/assignments',
  authorizeRoles(...TASK_MANAGEMENT_ROLES),
  addTaskAssignments
);

// History can be viewed by the assignee, their manager, or authorized administrators.
router.get(
  '/assignments/:assignmentId/history',
  authorizeRoles(...ALL_ORG_ROLES),
  getAssignmentStatusHistory
);

export default router;
