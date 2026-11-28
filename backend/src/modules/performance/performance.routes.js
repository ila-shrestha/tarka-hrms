import { Router } from 'express';
import { authorizeRoles } from '../../middlewares/authorize-roles.js';
import * as controller from './performance.controller.js';
import {
  authenticateToken,
  requirePasswordChangeComplete,
} from '../../middlewares/auth.middleware.js';

const router = Router();

router.use(authenticateToken, requirePasswordChangeComplete);
// Review cycles
router.get('/cycles', controller.getCycles);
router.post('/cycles', authorizeRoles('hr_admin'), controller.createCycle);
router.patch('/cycles/:cycleId/status', authorizeRoles('hr_admin'), controller.changeCycleStatus);

// Performance reviews
router.post('/reviews', authorizeRoles('manager', 'hr_admin'), controller.saveReview);
router.post(
  '/reviews/:reviewId/submit',
  authorizeRoles('manager', 'hr_admin'),
  controller.submitReview
);
router.patch(
  '/reviews/:reviewId/acknowledge',
  authorizeRoles('employee'),
  controller.acknowledgeReview
);
router.get('/reviews/me', controller.getMyReviews);
router.get(
  '/reviews/assigned',
  authorizeRoles('manager', 'hr_admin'),
  controller.getAssignedReviews
);
router.get('/reviews/organization', authorizeRoles('hr_admin'), controller.getOrganizationReviews);

// Feedback
router.post(
  '/feedback',
  authorizeRoles('employee', 'manager', 'hr_admin'),
  controller.sendFeedback
);
router.get('/feedback/me', controller.getMyFeedback);

export default router;
