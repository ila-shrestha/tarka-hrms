import express from 'express';

import {
  getOfficeAnnouncements,
  getOfficeAnnouncement,
  createOfficeAnnouncement,
  updateOfficeAnnouncement,
  cancelOfficeAnnouncement
} from './office-announcements.controller.js';

import { authorizeRoles } from '../../middlewares/authorize-roles.js';

const router = express.Router();

const ALL_ORG_ROLES = [
  'org_admin',
  'hr_admin',
  'manager',
  'employee'
];

const ANNOUNCEMENT_MANAGEMENT_ROLES = [
  'org_admin',
  'hr_admin'
];

// All organization roles can view office announcements.
router.get('/', authorizeRoles(...ALL_ORG_ROLES), getOfficeAnnouncements);

router.get('/:id', authorizeRoles(...ALL_ORG_ROLES), getOfficeAnnouncement);

// Only Org Admin and HR Admin can manage office announcements.
router.post(
  '/',
  authorizeRoles(...ANNOUNCEMENT_MANAGEMENT_ROLES),
  createOfficeAnnouncement
);

router.patch(
  '/:id',
  authorizeRoles(...ANNOUNCEMENT_MANAGEMENT_ROLES),
  updateOfficeAnnouncement
);

router.patch(
  '/:id/cancel',
  authorizeRoles(...ANNOUNCEMENT_MANAGEMENT_ROLES),
  cancelOfficeAnnouncement
);

export default router;
