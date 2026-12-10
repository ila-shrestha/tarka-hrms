import express from 'express';
import { createOrganization } from './platform-admin.organizations.controller.js';
import {
  authenticatePlatformAdmin,
  requirePlatformAdminPasswordChangeComplete,
} from '../../middlewares/platform-admin.middleware.js';
const router = express.Router();

router.post(
  '/',
  authenticatePlatformAdmin,
  requirePlatformAdminPasswordChangeComplete,
  createOrganization
);
export default router;
