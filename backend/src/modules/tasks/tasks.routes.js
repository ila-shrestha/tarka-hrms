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
} from './tasks.controller.js';

import {
  authenticateToken,
  requirePasswordChangeComplete,
} from '../../middlewares/auth.middleware.js';

import { authorizeRoles } from '../../middlewares/authorize-roles.js';

const router = express.Router();

router.use(authenticateToken, requirePasswordChangeComplete);

// Employee: own assignments and status updates.
router.get('/mine', authorizeRoles('employee'), getMyTasks);
router.patch('/assignments/:assignmentId/status', authorizeRoles('employee'), updateMyTaskStatus);

// HR Admin and Manager: task management and progress.
router.post('/', authorizeRoles('hr_admin', 'manager'), createTask);
router.get('/progress', authorizeRoles('hr_admin', 'manager'), getTaskProgress);

router.get('/:taskId/assignees', authorizeRoles('hr_admin', 'manager'), getTaskAssignees);

router.patch('/:taskId', authorizeRoles('hr_admin', 'manager'), editTask);

router.post('/:taskId/assignments', authorizeRoles('hr_admin', 'manager'), addTaskAssignments);

// History can be viewed by the assignee, their manager, or HR Admin.
router.get(
  '/assignments/:assignmentId/history',
  authorizeRoles('employee', 'manager', 'hr_admin'),
  getAssignmentStatusHistory
);

export default router;
