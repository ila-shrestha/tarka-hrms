import { many, one, pool } from '../../utils/query.js';
import { withTransaction } from '../../utils/transaction.js';
import { hashPassword } from '../../utils/password.js';
import { ensureLeaveBalances } from '../leave/leave.queries.js';

// Only these fields may be changed through updateEmployee.
const UPDATABLE_FIELDS = {
  fullName: 'full_name',
  phone: 'phone',
  department: 'department',
  jobTitle: 'job_title',
  joinDate: 'join_date',
  status: 'status',
  managerId: 'manager_id',
};

const EMPLOYEE_SELECT = `
  SELECT e.id, e.organization_id, e.user_id, e.manager_id, m.full_name AS manager_name,
         e.employee_code, e.full_name, e.phone, e.department, e.job_title,
         e.join_date, e.status, u.email, r.name AS role
    FROM employees e
    LEFT JOIN employees m ON m.id = e.manager_id AND m.organization_id = e.organization_id
    LEFT JOIN users u ON u.id = e.user_id AND u.organization_id = e.organization_id
    LEFT JOIN roles r ON r.id = u.role_id`;

export function createEmployee(
  orgId,
  {
    userId = null,
    managerId = null,
    employeeCode,
    fullName,
    phone = null,
    department = null,
    jobTitle = null,
    joinDate = null,
    status = 'active',
  },
  db = pool
) {
  return one(
    `INSERT INTO employees
       (organization_id, user_id, manager_id, employee_code, full_name, phone, department, job_title, join_date, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
    [
      orgId,
      userId,
      managerId,
      employeeCode,
      fullName,
      phone,
      department,
      jobTitle,
      joinDate,
      status,
    ],
    db
  );
}

// HR onboarding in one step: login account + employee profile + leave balances.
// All three are saved together or not at all.
export function createEmployeeWithUser(
  orgId,
  { email, password, roleName = 'employee', ...employeeFields },
  db
) {
  const work = async (client) => {
    const role = await one(`SELECT id FROM roles WHERE name = $1`, [roleName], client);
    if (!role) throw new Error(`Unknown role: ${roleName}`);

    const passwordHash = await hashPassword(password);
    const user = await one(
      `INSERT INTO users (organization_id, role_id, email, password_hash)
       VALUES ($1, $2, $3, $4) RETURNING id, email`,
      [orgId, role.id, String(email).trim().toLowerCase(), passwordHash],
      client
    );

    const employee = await createEmployee(orgId, { ...employeeFields, userId: user.id }, client);
    await ensureLeaveBalances(orgId, employee.id, new Date().getFullYear(), client);
    return getEmployeeById(orgId, employee.id, client);
  };
  return db ? work(db) : withTransaction(work);
}

export function getEmployeeById(orgId, employeeId, db = pool) {
  return one(
    `${EMPLOYEE_SELECT} WHERE e.organization_id = $1 AND e.id = $2`,
    [orgId, employeeId],
    db
  );
}

// Find the employee profile that belongs to a logged-in user (users.id from the JWT).
export function getEmployeeByUserId(orgId, userId, db = pool) {
  return one(
    `${EMPLOYEE_SELECT} WHERE e.organization_id = $1 AND e.user_id = $2`,
    [orgId, userId],
    db
  );
}

export function listEmployees(
  orgId,
  { department, status, search, limit = 50, offset = 0 } = {},
  db = pool
) {
  return many(
    `${EMPLOYEE_SELECT}
      WHERE e.organization_id = $1
        AND ($2::text IS NULL OR e.department = $2)
        AND ($3::text IS NULL OR e.status = $3)
        AND ($4::text IS NULL OR e.full_name ILIKE '%' || $4 || '%' OR e.employee_code ILIKE '%' || $4 || '%')
      ORDER BY e.full_name
      LIMIT $5 OFFSET $6`,
    [orgId, department ?? null, status ?? null, search ?? null, Math.min(limit, 200), offset],
    db
  );
}

export function listDirectReports(orgId, managerId, db = pool) {
  return many(
    `${EMPLOYEE_SELECT} WHERE e.organization_id = $1 AND e.manager_id = $2 ORDER BY e.full_name`,
    [orgId, managerId],
    db
  );
}

// Change only the fields you pass. Unknown fields are ignored.

export async function updateEmployee(orgId, employeeId, changes, db) {
  const work = async (client) => {
    const assignments = [];
    const values = [orgId, employeeId];

    for (const [key, column] of Object.entries(UPDATABLE_FIELDS)) {
      if (Object.hasOwn(changes, key)) {
        values.push(changes[key]);
        assignments.push(`${column} = $${values.length}`);
      }
    }

    if (assignments.length === 0) {
      return getEmployeeById(orgId, employeeId, client);
    }

    const updated = await one(
      `UPDATE employees
       SET ${assignments.join(', ')}
       WHERE organization_id = $1 AND id = $2
       RETURNING id, user_id`,
      values,
      client
    );

    if (!updated) return null;

    // Keep the linked login account in sync with employee status.
    // "on_leave" employees must still be able to log in.
    if (Object.hasOwn(changes, 'status') && updated.userId) {
      const isActive = changes.status !== 'inactive';

      await client.query(
        `UPDATE users
         SET is_active = $1
         WHERE id = $2 AND organization_id = $3`,
        [isActive, updated.userId, orgId]
      );
    }

    return getEmployeeById(orgId, employeeId, client);
  };

  // Reuse an existing transaction when a client is supplied.
  // Otherwise, create a transaction for both updates.
  return db ? work(db) : withTransaction(work);
}

// Mark someone inactive and block their login. History is kept.
export function deactivateEmployee(orgId, employeeId) {
  return updateEmployee(orgId, employeeId, { status: 'inactive' });
}
export async function resetEmployeePassword(orgId, employeeId, passwordHash, db = pool) {
  return one(
    `UPDATE users
     SET password_hash = $1,
         must_change_password = TRUE
     WHERE organization_id = $2
       AND id = (
         SELECT e.user_id
         FROM employees e
         JOIN users u
           ON u.id = e.user_id
          AND u.organization_id = e.organization_id
         JOIN roles r
           ON r.id = u.role_id
         WHERE e.organization_id = $2
           AND e.id = $3
           AND e.user_id IS NOT NULL
           AND r.name = 'employee'
       )
     RETURNING id`,
    [passwordHash, orgId, employeeId],
    db
  );
}
