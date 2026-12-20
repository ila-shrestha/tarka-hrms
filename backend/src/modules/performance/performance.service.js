import * as performanceQueries from './performance.queries.js';
import * as employeeQueries from '../employees/employees.queries.js';
import { mapDbError } from '../../utils/dbErrors.js';
import * as notificationQueries from '../notifications/notifications.queries.js';
import { withTransaction } from '../../utils/transaction.js';

const fail = (status, message) => {
  throw { status, message };
};

const run = async (action) => {
  try {
    return await action();
  } catch (error) {
    const mapped = mapDbError(error);
    throw mapped || error;
  }
};

const getEmployee = async (orgId, userId) => {
  const employee = await employeeQueries.getEmployeeByUserId(orgId, userId);

  if (!employee) {
    fail(404, 'Employee profile not found');
  }

  return employee;
};

const validateId = (value, label = 'ID') => {
  const id = Number(value);

  if (!Number.isInteger(id) || id <= 0) {
    fail(400, `Invalid ${label}`);
  }

  return id;
};

const validateDate = (value, label) => {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Number.isNaN(Date.parse(`${value}T00:00:00Z`)) ||
    new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) !== value
  ) {
    fail(400, `${label} must be a valid date in YYYY-MM-DD format`);
  }
};

const validateCycleDates = (startDate, endDate) => {
  validateDate(startDate, 'startDate');
  validateDate(endDate, 'endDate');

  if (endDate < startDate) {
    fail(400, 'endDate cannot be before startDate');
  }
};

// HR Admin creates a review cycle.
export const createCycle = (orgId, data) =>
  run(async () => {
    const name = typeof data.name === 'string' ? data.name.trim() : '';

    if (!name || name.length > 100) {
      fail(400, 'Cycle name is required and cannot exceed 100 characters');
    }

    validateCycleDates(data.startDate, data.endDate);

    return performanceQueries.createReviewCycle(orgId, {
      name,
      startDate: data.startDate,
      endDate: data.endDate,
    });
  });

// All roles can view review cycles in their organization.
export const getCycles = (orgId) => run(() => performanceQueries.listReviewCycles(orgId));

// HR Admin opens or closes a review cycle.
export const changeCycleStatus = (orgId, cycleId, status) =>
  run(async () => {
    const id = validateId(cycleId, 'review cycle ID');

    if (!['open', 'closed'].includes(status)) {
      fail(400, 'Status must be open or closed');
    }

    const cycle = await performanceQueries.getReviewCycleById(orgId, id);

    if (!cycle) {
      fail(404, 'Review cycle not found');
    }

    const updated = await performanceQueries.updateReviewCycleStatus(orgId, id, status);

    return updated;
  });

// Check whether the target employee is eligible for this reviewer.
const validateReviewTarget = async (orgId, reviewer, role, employeeId) => {
  const target = await employeeQueries.getEmployeeById(orgId, employeeId);

  if (!target || target.status !== 'active') {
    fail(404, 'Active employee not found');
  }

  if (target.id === reviewer.id) {
    fail(400, 'You cannot review yourself');
  }

  if (role === 'manager' && target.managerId !== reviewer.id) {
    fail(403, 'Managers can only review their direct reports');
  }

  return target;
};

// Org Admin and HR Admin can review any active employee.
// Managers can review only their direct reports.
export const savePerformanceReview = (orgId, userId, role, data) =>
  run(async () => {
    if (!['org_admin', 'hr_admin', 'manager'].includes(role)) {
      fail(403, 'You are not authorized to create performance reviews');
    }

    const cycleId = validateId(data.cycleId, 'review cycle ID');
    const employeeId = validateId(data.employeeId, 'employee ID');

    const reviewer = await getEmployee(orgId, userId);
    const cycle = await performanceQueries.getReviewCycleById(orgId, cycleId);

    if (!cycle) {
      fail(404, 'Review cycle not found');
    }

    if (cycle.status !== 'open') {
      fail(409, 'This review cycle is closed');
    }

    await validateReviewTarget(orgId, reviewer, role, employeeId);

    let rating = null;

    if (data.rating !== undefined && data.rating !== null && data.rating !== '') {
      rating = Number(data.rating);

      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        fail(400, 'Rating must be an integer between 1 and 5');
      }
    }

    let summary = null;

    if (data.summary !== undefined && data.summary !== null) {
      if (typeof data.summary !== 'string') {
        fail(400, 'Summary must be text');
      }

      summary = data.summary.trim() || null;
    }

    const review = await performanceQueries.saveReview(orgId, {
      cycleId,
      employeeId,
      reviewerId: reviewer.id,
      rating,
      summary,
    });

    if (!review) {
      fail(409, 'This review has already been submitted');
    }

    return review;
  });

// Reviewer submits a saved draft.
// Reviewer submits a saved draft and notifies the reviewed employee.
export const submitPerformanceReview = (orgId, userId, role, reviewId) =>
  run(async () => {
    const id = validateId(reviewId, 'review ID');
    const reviewer = await getEmployee(orgId, userId);

    const review = await performanceQueries.getReviewById(orgId, id);

    if (!review) {
      fail(404, 'Review not found');
    }

    if (review.reviewerId !== reviewer.id) {
      fail(403, 'You can only submit reviews assigned to you');
    }

    if (!['org_admin', 'hr_admin', 'manager'].includes(role)) {
      fail(403, 'You are not authorized to submit performance reviews');
    }

    await validateReviewTarget(orgId, reviewer, role, review.employeeId);
    if (review.status !== 'draft') {
      fail(409, 'Only draft reviews can be submitted');
    }

    if (review.rating === null) {
      fail(400, 'A rating is required before submitting a review');
    }

    const cycle = await performanceQueries.getReviewCycleById(orgId, review.cycleId);

    if (!cycle || cycle.status !== 'open') {
      fail(409, 'The review cycle is closed');
    }

    const employee = await employeeQueries.getEmployeeById(orgId, review.employeeId);

    if (!employee?.userId) {
      fail(404, 'Employee login account not found');
    }

    return withTransaction(async (client) => {
      const submitted = await performanceQueries.submitReview(orgId, id, reviewer.id, client);

      if (!submitted) {
        fail(409, 'This review is no longer a draft');
      }

      await notificationQueries.createNotification(
        orgId,
        employee.userId,
        {
          type: 'performance_review_submitted',
          title: 'Performance review submitted',
          message: 'Your performance review is ready for acknowledgement.',
          relatedType: 'performance_review',
          relatedId: id,
        },
        client
      );

      return submitted;
    });
  });

// Employee acknowledges their own submitted review.
export const acknowledgePerformanceReview = (orgId, userId, reviewId) =>
  run(async () => {
    const id = validateId(reviewId, 'review ID');
    const employee = await getEmployee(orgId, userId);

    const review = await performanceQueries.getReviewById(orgId, id);

    if (!review) {
      fail(404, 'Review not found');
    }

    if (review.employeeId !== employee.id) {
      fail(403, 'You can only acknowledge your own reviews');
    }

    if (review.status !== 'submitted') {
      fail(409, 'Only submitted reviews can be acknowledged');
    }

    return performanceQueries.acknowledgeReview(orgId, id, employee.id);
  });

// Employee views their own submitted and acknowledged reviews.
export const getMyReviews = (orgId, userId) =>
  run(async () => {
    const employee = await getEmployee(orgId, userId);

    return performanceQueries.listReviewsForEmployee(orgId, employee.id);
  });

// Manager views reviews they are responsible for.
export const getAssignedReviews = (orgId, userId) =>
  run(async () => {
    const reviewer = await getEmployee(orgId, userId);

    return performanceQueries.listReviewsForReviewer(orgId, reviewer.id);
  });

// HR Admin views all organization reviews.
export const getOrganizationReviews = (orgId, role) =>
  run(() => {
    if (!['org_admin', 'hr_admin'].includes(role)) {
      fail(403, 'You are not authorized to view organization-wide reviews');
    }

    return performanceQueries.listAllReviews(orgId);
  });

// Employees and managers can send feedback to another active employee.
export const sendFeedback = (orgId, userId, data) =>
  run(async () => {
    const sender = await getEmployee(orgId, userId);
    const receiverId = validateId(data.toEmployeeId, 'employee ID');

    if (receiverId === sender.id) {
      fail(400, 'You cannot send feedback to yourself');
    }

    const receiver = await employeeQueries.getEmployeeById(orgId, receiverId);

    if (!receiver || receiver.status !== 'active') {
      fail(404, 'Active employee not found');
    }

    const category = data.category ?? 'general';

    if (!['praise', 'improvement', 'general'].includes(category)) {
      fail(400, 'Category must be praise, improvement, or general');
    }

    if (typeof data.message !== 'string' || !data.message.trim()) {
      fail(400, 'Feedback message is required');
    }

    return performanceQueries.createFeedback(orgId, {
      fromEmployeeId: sender.id,
      toEmployeeId: receiver.id,
      category,
      message: data.message.trim(),
    });
  });

// Employee views feedback they have received.
export const getMyFeedback = (orgId, userId) =>
  run(async () => {
    const employee = await getEmployee(orgId, userId);

    return performanceQueries.listFeedbackForEmployee(orgId, employee.id);
  });
