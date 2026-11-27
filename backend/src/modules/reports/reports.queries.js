import { many, one, pool } from '../../utils/query.js';

// Every function filters by organization_id. Never remove that filter.

export function headcountByDepartment(orgId, db = pool) {
  return many(
    `SELECT department, total_employees, active_employees
       FROM report_headcount_by_department WHERE organization_id = $1 ORDER BY department`,
    [orgId], db
  );
}

// month is any date inside the month you want, for example '2026-11-01'. Optional.
export function monthlyHours(orgId, { month, employeeId } = {}, db = pool) {
  return many(
    `SELECT employee_id, full_name, month, sessions, worked_hours, break_hours
       FROM report_monthly_hours
      WHERE organization_id = $1
        AND ($2::date IS NULL OR month = date_trunc('month', $2::date)::date)
        AND ($3::int IS NULL OR employee_id = $3)
      ORDER BY month DESC, full_name`,
    [orgId, month ?? null, employeeId ?? null], db
  );
}

export function leaveUsage(orgId, { year, employeeId } = {}, db = pool) {
  return many(
    `SELECT employee_id, full_name, leave_type, year, allocated_days, used_days, remaining_days, pending_days
       FROM report_leave_usage
      WHERE organization_id = $1
        AND ($2::int IS NULL OR year = $2)
        AND ($3::int IS NULL OR employee_id = $3)
      ORDER BY full_name, leave_type`,
    [orgId, year ?? null, employeeId ?? null], db
  );
}

export function taskCompletionByEmployee(orgId, db = pool) {
  return many(
    `SELECT employee_id, full_name, total_tasks, done_tasks, in_progress_tasks, todo_tasks, completion_rate
       FROM report_task_completion WHERE organization_id = $1 ORDER BY full_name`,
    [orgId], db
  );
}

// The PRD's "task completion rate" for the whole organization. Null if there are no tasks yet.
export function taskCompletionOverall(orgId, db = pool) {
  return one(
    `SELECT total_tasks, done_tasks, completion_rate FROM report_task_completion_org WHERE organization_id = $1`,
    [orgId], db
  );
}

export function performanceSummary(orgId, db = pool) {
  return many(
    `SELECT employee_id, full_name, department, reviews_count, average_rating
       FROM employee_performance_summary WHERE organization_id = $1 ORDER BY full_name`,
    [orgId], db
  );
}

export function ratingByDepartment(orgId, { cycleId } = {}, db = pool) {
  return many(
    `SELECT cycle_id, cycle_name, department, review_count, average_rating
       FROM report_rating_by_department
      WHERE organization_id = $1 AND ($2::int IS NULL OR cycle_id = $2)
      ORDER BY cycle_name, department`,
    [orgId, cycleId ?? null], db
  );
}
