import * as performanceService from './performance.service.js';

const handle = (action) => async (req, res) => {
  try {
    const result = await action(req);
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    console.error('Performance API Error:', error);

    return res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Internal server error',
    });
  }
};

// Review cycles
export const createCycle = handle((req) =>
  performanceService.createCycle(req.user.organizationId, req.body)
);

export const getCycles = handle((req) => performanceService.getCycles(req.user.organizationId));

export const changeCycleStatus = handle((req) =>
  performanceService.changeCycleStatus(req.user.organizationId, req.params.cycleId, req.body.status)
);

// Performance reviews
export const saveReview = handle((req) =>
  performanceService.savePerformanceReview(
    req.user.organizationId,
    req.user.userId,
    req.user.role,
    req.body
  )
);

export const submitReview = handle((req) =>
  performanceService.submitPerformanceReview(
    req.user.organizationId,
    req.user.userId,
    req.user.role,
    req.params.reviewId
  )
);

export const acknowledgeReview = handle((req) =>
  performanceService.acknowledgePerformanceReview(
    req.user.organizationId,
    req.user.userId,
    req.params.reviewId
  )
);

export const getMyReviews = handle((req) =>
  performanceService.getMyReviews(req.user.organizationId, req.user.userId)
);

export const getAssignedReviews = handle((req) =>
  performanceService.getAssignedReviews(req.user.organizationId, req.user.userId)
);

export const getOrganizationReviews = handle((req) =>
  performanceService.getOrganizationReviews(req.user.organizationId, req.user.role)
);

// Feedback
export const sendFeedback = handle((req) =>
  performanceService.sendFeedback(req.user.organizationId, req.user.userId, req.body)
);

export const getMyFeedback = handle((req) =>
  performanceService.getMyFeedback(req.user.organizationId, req.user.userId)
);
