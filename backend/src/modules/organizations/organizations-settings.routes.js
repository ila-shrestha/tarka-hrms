import { Router } from 'express';
import {
  authenticateToken,
  requirePasswordChangeComplete,
} from '../../middlewares/auth.middleware.js';
import { authorizeRoles } from '../../middlewares/authorize-roles.js';

import {
  getProductiveTimeSettingsController,
  updateProductiveTimeSettingsController,
} from './organizations-settings.controller.js';

const router = Router();

const ALL_ORG_ROLES = ['org_admin', 'hr_admin', 'manager', 'employee'];

router.use(authenticateToken, requirePasswordChangeComplete);

// All organization roles can view settings.
router.get(
  '/productive-time-settings',
  authorizeRoles(...ALL_ORG_ROLES),
  getProductiveTimeSettingsController
);

// Only Org Admin can update company-wide settings.
router.put(
  '/productive-time-settings',
  authorizeRoles('org_admin'),
  updateProductiveTimeSettingsController
);

export default router;
