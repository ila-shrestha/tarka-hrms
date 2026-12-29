import { many, one, pool } from '../../utils/query.js';

// ---------- leave types (each organization defines its own) ----------

export function createLeaveType(orgId, { name, daysPerYear, isPaid = true }, db = pool) {
  return one(
    `INSERT INTO leave_types (organization_id, name, days_per_year, is_paid)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [orgId, name, daysPerYear, isPaid],
    db
  );
}

export function listLeaveTypes(orgId, db = pool) {
  return many(`SELECT * FROM leave_types WHERE organization_id = $1 ORDER BY name`, [orgId], db);
}

// ---------- balances ----------

// Give an employee a balance row for every leave type of their organization.
// Safe to call again: existing rows are left alone.
export async function ensureLeaveBalances(orgId, employeeId, year, db = pool) {
  await db.query(
    `INSERT INTO leave_balances (organization_id, employee_id, leave_type_id, year, allocated_days)
     SELECT $1, $2, lt.id, $3, lt.days_per_year
     FROM leave_types lt
     WHERE lt.organization_id = $1
     ON CONFLICT (employee_id, leave_type_id, year) DO NOTHING`,
    [orgId, employeeId, year]
  );
  return getLeaveBalances(orgId, employeeId, year, db);
}

export function getLeaveBalances(orgId, employeeId, year, db = pool) {
  return many(
    `SELECT b.id, b.employee_id, b.leave_type_id, lt.name AS leave_type, b.year,
            b.allocated_days, b.used_days, b.remaining_days
     FROM leave_balances b
     JOIN leave_types lt ON lt.id = b.leave_type_id AND lt.organization_id = b.organization_id
     WHERE b.organization_id = $1 AND b.employee_id = $2 AND b.year = $3
     ORDER BY lt.name`,
    [orgId, employeeId, year],
    db
  );
}
// Ensure every employee has a balance row for every leave type in the organization.
export async function ensureOrganizationLeaveBalances(orgId, year, db = pool) {
  await db.query(
    `INSERT INTO leave_balances
       (organization_id, employee_id, leave_type_id, year, allocated_days)
     SELECT e.organization_id, e.id, lt.id, $2, lt.days_per_year
     FROM employees e
     JOIN leave_types lt ON lt.organization_id = e.organization_id
     WHERE e.organization_id = $1
     ON CONFLICT (employee_id, leave_type_id, year) DO NOTHING`,
    [orgId, year]
  );

  return listOrganizationLeaveBalances(orgId, year, db);
}

// List all employees' leave balances for one organization and year.
export function listOrganizationLeaveBalances(orgId, year, db = pool) {
  return many(
    `SELECT b.id, b.employee_id, e.full_name AS employee_name,
            e.employee_code, e.department, e.status AS employee_status,
            b.leave_type_id, lt.name AS leave_type, b.year,
            b.allocated_days, b.used_days, b.remaining_days
     FROM leave_balances b
     JOIN employees e
       ON e.id = b.employee_id
      AND e.organization_id = b.organization_id
     JOIN leave_types lt
       ON lt.id = b.leave_type_id
      AND lt.organization_id = b.organization_id
     WHERE b.organization_id = $1
       AND b.year = $2
     ORDER BY e.full_name, lt.name`,
    [orgId, year],
    db
  );
}

// HR Admin views all leave requests in their organization.
export function listOrganizationLeaveRequests(orgId, { status, employeeId } = {}, db = pool) {
  return many(
    `SELECT r.*, lt.name AS leave_type,
            e.full_name AS employee_name, e.employee_code,
            e.department, e.status AS employee_status
     FROM leave_requests r
     JOIN employees e
       ON e.id = r.employee_id
      AND e.organization_id = r.organization_id
     JOIN leave_types lt
       ON lt.id = r.leave_type_id
      AND lt.organization_id = r.organization_id
     WHERE r.organization_id = $1
       AND ($2::text IS NULL OR r.status = $2)
       AND ($3::int IS NULL OR r.employee_id = $3)
     ORDER BY r.start_date DESC, r.created_at DESC`,
    [orgId, status ?? null, employeeId ?? null],
    db
  );
}

export function getLeaveBalanceForUpdate(orgId, employeeId, leaveTypeId, year, db = pool) {
  return one(
    `SELECT id, employee_id, leave_type_id, year,
            allocated_days, used_days, remaining_days
       FROM leave_balances
      WHERE organization_id = $1
        AND employee_id = $2
        AND leave_type_id = $3
        AND year = $4
      FOR UPDATE`,
    [orgId, employeeId, leaveTypeId, year],
    db
  );
}

// ---------- requests ----------

export function createLeaveRequest(
  orgId,
  { employeeId, leaveTypeId, startDate, endDate, days, reason = null },
  db = pool
) {
  return one(
    `INSERT INTO leave_requests
       (organization_id, employee_id, leave_type_id, start_date, end_date, days, reason)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [orgId, employeeId, leaveTypeId, startDate, endDate, days, reason],
    db
  );
}

export function createLeaveDayAllocations(
  orgId,
  employeeId,
  leaveRequestId,
  dailyAllocations,
  db = pool
) {
  return db.query(
    `INSERT INTO leave_day_allocations
       (organization_id, employee_id, leave_request_id, leave_date, days)
     SELECT $1, $2, $3, allocation.date::date, allocation.days
     FROM jsonb_to_recordset($4::jsonb)
       AS allocation(date text, days numeric)
     RETURNING *`,
    [orgId, employeeId, leaveRequestId, JSON.stringify(dailyAllocations)]
  );
}

// Approve or reject a PENDING request. Returns null if it is not pending (or not found).
// Approving updates the balance automatically inside the database.
export function reviewLeaveRequest(orgId, requestId, reviewerId, decision, note = null, db = pool) {
  if (!['approved', 'rejected'].includes(decision)) {
    throw new Error("decision must be 'approved' or 'rejected'");
  }
  return one(
    `UPDATE leave_requests
        SET status = $4, reviewed_by = $3, reviewed_at = NOW(), review_note = $5
      WHERE id = $2 AND organization_id = $1 AND status = 'pending'
      RETURNING *`,
    [orgId, requestId, reviewerId, decision, note],
    db
  );
}

// The employee cancels their own pending or approved request. Approved days are given back.
export function cancelLeaveRequest(orgId, requestId, employeeId, db = pool) {
  return one(
    `UPDATE leave_requests SET status = 'cancelled'
      WHERE id = $2 AND organization_id = $1 AND employee_id = $3
        AND status IN ('pending', 'approved')
      RETURNING *`,
    [orgId, requestId, employeeId],
    db
  );
}

export function listLeaveRequestsForEmployee(orgId, employeeId, { status } = {}, db = pool) {
  return many(
    `SELECT r.*, lt.name AS leave_type
       FROM leave_requests r
       JOIN leave_types lt ON lt.id = r.leave_type_id AND lt.organization_id = r.organization_id
      WHERE r.organization_id = $1 AND r.employee_id = $2
        AND ($3::text IS NULL OR r.status = $3)
      ORDER BY r.start_date DESC`,
    [orgId, employeeId, status ?? null],
    db
  );
}

// CEO sees Manager and HR Admin requests.
// Managers see only direct-report Employee requests.
export function listPendingLeaveRequests(
  orgId,
  { managerId = null, reviewerRole } = {},
  db = pool
) {
  return many(
    `SELECT r.*, lt.name AS leave_type, e.full_name AS employee_name
       FROM leave_requests r
       JOIN employees e
         ON e.id = r.employee_id
        AND e.organization_id = r.organization_id
       JOIN users u
         ON u.id = e.user_id
        AND u.organization_id = e.organization_id
       JOIN roles role
         ON role.id = u.role_id
       JOIN leave_types lt
         ON lt.id = r.leave_type_id
        AND lt.organization_id = r.organization_id
      WHERE r.organization_id = $1
        AND r.status = 'pending'
        AND (
          (
            $2::text = 'org_admin'
            AND role.name IN ('manager', 'hr_admin')
          )
          OR (
            $2::text = 'manager'
            AND e.manager_id = $3
            AND role.name = 'employee'
          )
        )
      ORDER BY r.start_date`,
    [orgId, reviewerRole, managerId],
    db
  );
}

// Find one leave request inside the current organization,
// including employee role and reporting manager for approval authorization.
export function getLeaveRequestById(orgId, requestId, db = pool) {
  return one(
    `SELECT
        r.*,
        lt.name AS leave_type,
        e.user_id AS employee_user_id,
        e.manager_id AS employee_manager_id,
        role.name AS employee_role
       FROM leave_requests r
       JOIN leave_types lt
         ON lt.id = r.leave_type_id
        AND lt.organization_id = r.organization_id
       JOIN employees e
         ON e.id = r.employee_id
        AND e.organization_id = r.organization_id
       JOIN users u
         ON u.id = e.user_id
        AND u.organization_id = e.organization_id
       JOIN roles role
         ON role.id = u.role_id
      WHERE r.organization_id = $1
        AND r.id = $2`,
    [orgId, requestId],
    db
  );
}
