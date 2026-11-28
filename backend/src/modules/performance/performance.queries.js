import { many, one, pool } from '../../utils/query.js';

export function createReviewCycle(orgId, { name, startDate, endDate }, db = pool) {
  return one(
    `INSERT INTO review_cycles (organization_id, name, start_date, end_date)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [orgId, name, startDate, endDate],
    db
  );
}

export function listReviewCycles(orgId, db = pool) {
  return many(
    `SELECT * FROM review_cycles WHERE organization_id = $1 ORDER BY start_date DESC`,
    [orgId],
    db
  );
}

// Create or update a DRAFT review. Returns null if the review is already submitted.
export function saveReview(
  orgId,
  { cycleId, employeeId, reviewerId, rating = null, summary = null },
  db = pool
) {
  return one(
    `INSERT INTO performance_reviews (organization_id, cycle_id, employee_id, reviewer_id, rating, summary)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (cycle_id, employee_id) DO UPDATE
        SET reviewer_id = EXCLUDED.reviewer_id, rating = EXCLUDED.rating, summary = EXCLUDED.summary
      WHERE performance_reviews.status = 'draft'
     RETURNING *`,
    [orgId, cycleId, employeeId, reviewerId, rating, summary],
    db
  );
}

// Submit a draft. Only its reviewer can do it. A draft without a rating throws a check error.
export function submitReview(orgId, reviewId, reviewerId, db = pool) {
  return one(
    `UPDATE performance_reviews SET status = 'submitted', submitted_at = NOW()
      WHERE id = $2 AND organization_id = $1 AND reviewer_id = $3 AND status = 'draft'
      RETURNING *`,
    [orgId, reviewId, reviewerId],
    db
  );
}

// The reviewed employee confirms they have read it.
export function acknowledgeReview(orgId, reviewId, employeeId, db = pool) {
  return one(
    `UPDATE performance_reviews SET status = 'acknowledged'
      WHERE id = $2 AND organization_id = $1 AND employee_id = $3 AND status = 'submitted'
      RETURNING *`,
    [orgId, reviewId, employeeId],
    db
  );
}

// Employees only see reviews that are submitted or acknowledged; reviewers see drafts too.
export function listReviewsForEmployee(
  orgId,
  employeeId,
  { includeDrafts = false } = {},
  db = pool
) {
  return many(
    `SELECT r.*, c.name AS cycle_name, rv.full_name AS reviewer_name
       FROM performance_reviews r
       JOIN review_cycles c ON c.id = r.cycle_id AND c.organization_id = r.organization_id
       JOIN employees rv ON rv.id = r.reviewer_id AND rv.organization_id = r.organization_id
      WHERE r.organization_id = $1 AND r.employee_id = $2
        AND ($3::boolean OR r.status <> 'draft')
      ORDER BY c.start_date DESC`,
    [orgId, employeeId, includeDrafts],
    db
  );
}

export function createFeedback(
  orgId,
  { fromEmployeeId, toEmployeeId, category = 'general', message },
  db = pool
) {
  return one(
    `INSERT INTO feedback (organization_id, from_employee_id, to_employee_id, category, message)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [orgId, fromEmployeeId, toEmployeeId, category, message],
    db
  );
}

export function listFeedbackForEmployee(orgId, employeeId, db = pool) {
  return many(
    `SELECT f.id, f.category, f.message, f.created_at, f.from_employee_id, e.full_name AS from_name
       FROM feedback f
       JOIN employees e ON e.id = f.from_employee_id AND e.organization_id = f.organization_id
      WHERE f.organization_id = $1 AND f.to_employee_id = $2
      ORDER BY f.created_at DESC`,
    [orgId, employeeId],
    db
  );
}

// Get a review cycle by ID.
export function getReviewCycleById(orgId, cycleId, db = pool) {
  return one(
    `SELECT * FROM review_cycles
      WHERE organization_id = $1 AND id = $2`,
    [orgId, cycleId],
    db
  );
}

// Change a review cycle between open and closed.
export function updateReviewCycleStatus(orgId, cycleId, status, db = pool) {
  return one(
    `UPDATE review_cycles
        SET status = $3
      WHERE organization_id = $1 AND id = $2
      RETURNING *`,
    [orgId, cycleId, status],
    db
  );
}

// Reviews assigned to a particular reviewer, including drafts.
export function listReviewsForReviewer(orgId, reviewerId, db = pool) {
  return many(
    `SELECT r.*, c.name AS cycle_name, e.full_name AS employee_name
       FROM performance_reviews r
       JOIN review_cycles c
         ON c.id = r.cycle_id AND c.organization_id = r.organization_id
       JOIN employees e
         ON e.id = r.employee_id AND e.organization_id = r.organization_id
      WHERE r.organization_id = $1 AND r.reviewer_id = $2
      ORDER BY c.start_date DESC, e.full_name`,
    [orgId, reviewerId],
    db
  );
}

// All organization reviews, for HR Admin.
export function listAllReviews(orgId, db = pool) {
  return many(
    `SELECT r.*, c.name AS cycle_name,
            e.full_name AS employee_name,
            rv.full_name AS reviewer_name
       FROM performance_reviews r
       JOIN review_cycles c
         ON c.id = r.cycle_id AND c.organization_id = r.organization_id
       JOIN employees e
         ON e.id = r.employee_id AND e.organization_id = r.organization_id
       JOIN employees rv
         ON rv.id = r.reviewer_id AND rv.organization_id = r.organization_id
      WHERE r.organization_id = $1
      ORDER BY c.start_date DESC, e.full_name`,
    [orgId],
    db
  );
}

export function getReviewById(orgId, reviewId, db = pool) {
  return one(
    `SELECT * FROM performance_reviews
      WHERE organization_id = $1 AND id = $2`,
    [orgId, reviewId],
    db
  );
}
