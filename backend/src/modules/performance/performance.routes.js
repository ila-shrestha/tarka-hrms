import { Router } from 'express';
import { authorizeRoles } from '../../middlewares/authorize-roles.js';
import * as controller from './performance.controller.js';
import {
  authenticateToken,
  requirePasswordChangeComplete,
} from '../../middlewares/auth.middleware.js';

const router = Router();

router.use(authenticateToken, requirePasswordChangeComplete);

const ALL_ORG_ROLES = ['org_admin', 'hr_admin', 'manager', 'employee'];
const ADMIN_ROLES = ['org_admin', 'hr_admin'];
const REVIEW_MANAGEMENT_ROLES = ['org_admin', 'hr_admin', 'manager'];

// Review cycles.
router.get('/cycles', authorizeRoles(...ALL_ORG_ROLES), controller.getCycles);
router.post('/cycles', authorizeRoles(...ADMIN_ROLES), controller.createCycle);
router.patch('/cycles/:cycleId/status', authorizeRoles(...ADMIN_ROLES), controller.changeCycleStatus);

// Performance reviews.
router.post('/reviews', authorizeRoles(...REVIEW_MANAGEMENT_ROLES), controller.saveReview);

router.post(
  '/reviews/:reviewId/submit',
  authorizeRoles(...REVIEW_MANAGEMENT_ROLES),
  controller.submitReview
);

router.patch(
  '/reviews/:reviewId/acknowledge',
  authorizeRoles(...ALL_ORG_ROLES),
  controller.acknowledgeReview
);

router.get('/reviews/me', authorizeRoles(...ALL_ORG_ROLES), controller.getMyReviews);

router.get(
  '/reviews/assigned',
  authorizeRoles(...REVIEW_MANAGEMENT_ROLES),
  controller.getAssignedReviews
);

router.get('/reviews/organization', authorizeRoles(...ADMIN_ROLES), controller.getOrganizationReviews);

// Feedback.
router.post('/feedback', authorizeRoles(...ALL_ORG_ROLES), controller.sendFeedback);
router.get('/feedback/me', authorizeRoles(...ALL_ORG_ROLES), controller.getMyFeedback);

export default router;
