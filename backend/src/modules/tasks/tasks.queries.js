import { many, one, pool } from '../../utils/query.js';

export function createTask(
  orgId,
  { title, description = null, priority = 'medium', dueDate = null, createdBy },
  db = pool
) {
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
            t.created_by, c.full_name AS created_by_name, r.name AS created_by_role
       FROM task_assignments a
       JOIN tasks t ON t.id = a.task_id AND t.organization_id = a.organization_id
       JOIN employees c ON c.id = t.created_by AND c.organization_id = t.organization_id
       LEFT JOIN users creator_user ON creator_user.id = c.user_id AND creator_user.organization_id = c.organization_id
       LEFT JOIN roles r ON r.id = creator_user.role_id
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
    `SELECT old_status, new_status, changed_at
       FROM task_status_history
      WHERE organization_id = $1
        AND assignment_id = $2
      ORDER BY id`,
    [orgId, assignmentId],
    db
  );
}

// Get one task within an organization.
export function getTaskById(orgId, taskId, db = pool) {
  return one(
    `SELECT * FROM tasks
      WHERE organization_id = $1 AND id = $2`,
    [orgId, taskId],
    db
  );
}

// Update task details using an explicit field allowlist.
export async function updateTaskDetails(orgId, taskId, changes, db = pool) {
  const allowedFields = {
    title: 'title',
    description: 'description',
    priority: 'priority',
    dueDate: 'due_date',
  };

  const assignments = [];
  const values = [orgId, taskId];

  for (const [key, column] of Object.entries(allowedFields)) {
    if (Object.hasOwn(changes, key)) {
      values.push(changes[key]);
      assignments.push(`${column} = $${values.length}`);
    }
  }

  if (assignments.length === 0) {
    return getTaskById(orgId, taskId, db);
  }

  return one(
    `UPDATE tasks
        SET ${assignments.join(', ')}
      WHERE organization_id = $1 AND id = $2
      RETURNING *`,
    values,
    db
  );
}

// Manager view: tasks assigned to their direct reports.
export function listTeamTaskProgress(orgId, managerEmployeeId, db = pool) {
  return many(
    `SELECT DISTINCT p.*, eu.email AS employee_email, a.employee_id
       FROM task_progress p
       JOIN tasks t ON t.id = p.task_id AND t.organization_id = p.organization_id
       JOIN task_assignments a
         ON a.organization_id = p.organization_id
        AND a.task_id = p.task_id
       JOIN employees e
         ON e.id = a.employee_id
        AND e.organization_id = a.organization_id
       LEFT JOIN users eu
         ON eu.id = e.user_id
        AND eu.organization_id = e.organization_id
      WHERE p.organization_id = $1
        AND e.manager_id = $2
      ORDER BY p.due_date NULLS LAST, p.task_id`,
    [orgId, managerEmployeeId],
    db
  );
}

export async function deleteTask(orgId, taskId, db = pool) {
  await db.query(
    `DELETE FROM task_status_history
      WHERE organization_id = $1
        AND assignment_id IN (SELECT id FROM task_assignments WHERE organization_id = $1 AND task_id = $2)`,
    [orgId, taskId]
  );
  await db.query('DELETE FROM task_assignments WHERE organization_id = $1 AND task_id = $2', [orgId, taskId]);
  return one('DELETE FROM tasks WHERE organization_id = $1 AND id = $2 RETURNING id', [orgId, taskId], db);
}

// Get an assignment and its task details for permission checks.
export function getAssignmentById(orgId, assignmentId, db = pool) {
  return one(
    `SELECT a.id AS assignment_id,
            a.employee_id,
            e.manager_id AS assignee_manager_id,
            a.status,
            t.id AS task_id,
            t.created_by,
            t.title
       FROM task_assignments a
       JOIN tasks t
         ON t.id = a.task_id
        AND t.organization_id = a.organization_id
       JOIN employees e
         ON e.id = a.employee_id
        AND e.organization_id = a.organization_id
      WHERE a.organization_id = $1
        AND a.id = $2`,
    [orgId, assignmentId],
    db
  );
}

export function getActiveEmployeesByIds(orgId, employeeIds, db = pool) {
  return many(
    `SELECT id, manager_id, user_id
       FROM employees
      WHERE organization_id = $1
        AND id = ANY($2::int[])
        AND status = 'active'`,
    [orgId, employeeIds],
    db
  );
}

export function getActiveEmployeesByUserIds(orgId, userIds, db = pool) {
  return many(
    `SELECT id, manager_id, user_id
       FROM employees
      WHERE organization_id = $1
        AND user_id = ANY($2::int[])
        AND status = 'active'`,
    [orgId, userIds],
    db
  );
}
