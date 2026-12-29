import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import pool from '../src/config/db.js';
import { registerOrganization } from '../src/modules/organizations/organizations.queries.js';
import { createEmployeeWithUser } from '../src/modules/employees/employees.queries.js';
import { recalculateWorkday } from '../src/modules/attendance/attendance-workdays.service.js';

assert.equal(
  process.env.DB_NAME,
  'tarka_hrms_schema_final_test',
  'Tests must use the isolated local test database'
);

let organizationId;
let employee;
let workdayIds = [];

const stamp = Date.now();

before(async () => {
  const result = await registerOrganization({
    name: `Workday Service Test ${stamp}`,
    email: `workday.org.${stamp}@test.test`,
    adminEmail: `workday.admin.${stamp}@test.test`,
    adminPassword: 'Temporary@123',
    adminFullName: 'Workday Test Admin',
  });

  organizationId = result.organization.id;

  employee = await createEmployeeWithUser(organizationId, {
    email: `workday.employee.${stamp}@test.test`,
    password: 'Temporary@123',
    employeeCode: `W${String(stamp).slice(-8)}`,
    fullName: 'Workday Test Employee',
    managerId: result.admin.id,
  });

  await pool.query(
    `UPDATE organization_productive_time_settings
     SET hours_rule_mode = 'required',
         default_target_minutes = 360,
         flexible_day_cutoff_time = '03:30',
         workday_boundary = '04:00'
     WHERE organization_id = $1`,
    [organizationId]
  );
});

after(async () => {
  await pool.end();
});

async function createWorkday({ status = 'incomplete', cutoff = 'past', exemptionReason = null }) {
  const offset = workdayIds.length;

  const result = await pool.query(
    `INSERT INTO employee_workdays (
       organization_id,
       employee_id,
       work_date,
       resolved_workday_boundary,
       workday_start_at,
       workday_end_at,
       cutoff_at,
       target_minutes,
       final_target_minutes,
       hours_rule_mode_snapshot,
       status,
       exemption_reason
     )
     VALUES (
       $1, $2, $3, '04:00',
       NOW() - INTERVAL '1 day' - ($6 * INTERVAL '2 days'),
       NOW() + INTERVAL '1 day' - ($6 * INTERVAL '2 days'),
       CASE
         WHEN $7 = 'past' THEN NOW() - INTERVAL '1 hour'
         WHEN $7 = 'future' THEN NOW() + INTERVAL '1 hour'
         ELSE NULL
       END,
       360, 360, 'required', $4, $5
     )
     RETURNING id`,
    [
      organizationId,
      employee.id,
      `2026-12-${String(10 + offset).padStart(2, '0')}`,
      status,
      exemptionReason,
      offset,
      cutoff,
    ]
  );

  const id = result.rows[0].id;
  workdayIds.push(id);

  return id;
}

async function recalculate(workdayId) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const result = await recalculateWorkday(organizationId, workdayId, client);

    await client.query('COMMIT');

    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

test('Target reached immediately produces Met, even with an open session', async () => {
  const workdayId = await createWorkday({ cutoff: 'past' });

  await pool.query(
    `INSERT INTO work_sessions (
       organization_id,
       employee_id,
       workday_id,
       started_at,
       ended_at
     )
     VALUES (
       $1, $2, $3,
       NOW() - INTERVAL '7 hours',
       NOW() - INTERVAL '1 hour'
     )`,
    [organizationId, employee.id, workdayId]
  );

  await pool.query(
    `INSERT INTO work_sessions (
       organization_id,
       employee_id,
       workday_id,
       started_at
     )
     VALUES ($1, $2, $3, NOW() - INTERVAL '1 hour')`,
    [organizationId, employee.id, workdayId]
  );

  const result = await recalculate(workdayId);

  assert.equal(result.status, 'met');
  assert.equal(result.hasOpenSession, true);
});

test('Unsettled workday produces Incomplete', async () => {
  const workdayId = await createWorkday({ cutoff: 'future' });

  const result = await recalculate(workdayId);

  assert.equal(result.status, 'incomplete');
});

test('Settled workday below target produces Short', async () => {
  const workdayId = await createWorkday({ cutoff: 'past' });

  const result = await recalculate(workdayId);

  assert.equal(result.status, 'short');
});

test('Exempt workday produces Exempt', async () => {
  const workdayId = await createWorkday({
    cutoff: 'past',
    exemptionReason: 'holiday',
  });

  const result = await recalculate(workdayId);

  assert.equal(result.status, 'exempt');
});

test('Missing cutoff keeps workday Incomplete and flags manager review', async () => {
  const workdayId = await createWorkday({ cutoff: 'none' });

  const result = await recalculate(workdayId);

  assert.equal(result.status, 'incomplete');
  assert.equal(result.statusReason, 'no_cutoff_configured');
  assert.equal(result.needsManagerReview, true);
});
