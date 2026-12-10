import express from 'express';
import { login, getCurrentAdmin, updatePassword } from './platform-admin.controller.js';

import {
  authenticatePlatformAdmin,
  requirePlatformAdminPasswordChangeComplete,
} from '../../middlewares/platform-admin.middleware.js';

const router = express.Router();

router.post('/login', login);

// Authenticated admins can change their password, including temporary-password users.
router.post('/change-password', authenticatePlatformAdmin, updatePassword);

// Other protected routes require password change completion.
router.get(
  '/me',
  authenticatePlatformAdmin,
  requirePlatformAdminPasswordChangeComplete,
  getCurrentAdmin
);

export default router;
