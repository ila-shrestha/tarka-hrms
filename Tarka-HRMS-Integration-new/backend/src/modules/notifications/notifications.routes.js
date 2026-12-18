import { Router } from 'express';
import {
  authenticateToken,
  requirePasswordChangeComplete,
} from '../../middlewares/auth.middleware.js';
import * as notificationController from './notifications.controller.js';

const router = Router();

// All notification endpoints require an authenticated user
// who has completed the temporary-password change.
router.use(authenticateToken);
router.use(requirePasswordChangeComplete);

// GET /api/notifications
router.get('/', notificationController.getMyNotifications);

// GET /api/notifications/unread-count
router.get('/unread-count', notificationController.getMyUnreadCount);

// PATCH /api/notifications/read-all
router.patch('/read-all', notificationController.markAllAsRead);

// PATCH /api/notifications/:id/read
router.patch('/:id/read', notificationController.markAsRead);

export default router;
