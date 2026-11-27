import { many, one, pool } from '../../utils/query.js';

export function createTask(orgId, { title, description = null, priority = 'medium', dueDate = null, createdBy }, db = pool) {
  return one(
    `INSERT INTO tasks (organization_id, title, description, priority, due_date, created_by)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [orgId, title, description, priority, dueDate, createdBy],
    db
  );
}

export function assignTask(orgId, taskId, employeeId, assignedBy, db = pool) {
  return one(
    `INSERT INTO task_assignments (organization_id, task_id, employee_id, assigned_by)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [orgId, taskId, employeeId, assignedBy],
    db
  );
}

// Change an assignment's status. Pass employeeId to allow only the assignee to do it.
// Returns null if not found. completed_at and the history row are written by the database.
export function updateAssignmentStatus(orgId, assignmentId, status, employeeId = null, db = pool) {
  return one(
    `UPDATE task_assignments SET status = $3
      WHERE id = $2 AND organization_id = $1 AND ($4::int IS NULL OR employee_id = $4)
      RETURNING *`,
    [orgId, assignmentId, status, employeeId],
    db
  );
}

export function listTasksForEmployee(orgId, employeeId, { status } = {}, db = pool) {
  return many(
    `SELECT a.id AS assignment_id, a.status, a.assigned_at, a.completed_at,
            t.id AS task_id, t.title, t.description, t.priority, t.due_date,
            t.created_by, c.full_name AS created_by_name
       FROM task_assignments a
       JOIN tasks t ON t.id = a.task_id AND t.organization_id = a.organization_id
       JOIN employees c ON c.id = t.created_by AND c.organization_id = t.organization_id
      WHERE a.organization_id = $1 AND a.employee_id = $2
        AND ($3::text IS NULL OR a.status = $3)
      ORDER BY t.due_date NULLS LAST, t.id`,
    [orgId, employeeId, status ?? null],
    db
  );
}

// Tasks a manager created, with progress of everyone assigned.
export function listTaskProgress(orgId, { createdBy } = {}, db = pool) {
  return many(
    `SELECT p.*
       FROM task_progress p
       JOIN tasks t ON t.id = p.task_id AND t.organization_id = p.organization_id
      WHERE p.organization_id = $1 AND ($2::int IS NULL OR t.created_by = $2)
      ORDER BY p.due_date NULLS LAST, p.task_id`,
    [orgId, createdBy ?? null],
    db
  );
}

export function getTaskAssignees(orgId, taskId, db = pool) {
  return many(
    `SELECT a.id AS assignment_id, a.employee_id, e.full_name, a.status, a.completed_at
       FROM task_assignments a
       JOIN employees e ON e.id = a.employee_id AND e.organization_id = a.organization_id
      WHERE a.organization_id = $1 AND a.task_id = $2
      ORDER BY e.full_name`,
    [orgId, taskId],
    db
  );
}

export function getAssignmentHistory(orgId, assignmentId, db = pool) {
  return many(
    `SELECT old_status, new_status, changed_at FROM task_status_history
      WHERE organization_id = $1 AND assignment_id = $2 ORDER BY id`,
    [orgId, assignmentId],
    db
  );
}
