import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';

import app from '../src/app.js';
import pool from '../src/config/db.js';
import { registerOrganization } from '../src/modules/organizations/organizations.queries.js';
import { createEmployeeWithUser } from '../src/modules/employees/employees.queries.js';
import { changePassword } from '../src/modules/auth/auth.service.js';

assert.equal(
  process.env.DB_NAME,
  'tarka_hrms_schema_final_test',
  'API tests must use tarka_hrms_schema_final_test, never the main database'
);

const stamp = Date.now();
const temporaryPassword = 'Temporary@123';
const permanentPassword = 'Permanent@456';

let server;
let baseUrl;
let organizationId;
let admin;
let employee;
let adminToken;
let employeeToken;

async function api(path, { method = 'GET', token, body } = {}) {
  const headers = {};

  if (token) headers.Authorization = `Bearer ${token}`;

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const data = await response.json();

  return { response, data };
}

async function login(email) {
  const { response, data } = await api('/api/auth/login', {
    method: 'POST',
    body: { email, password: permanentPassword },
  });

  assert.equal(response.status, 200, `Login failed for ${email}`);

  return data.token;
}

before(async () => {
  const result = await registerOrganization({
    name: `Attendance API Test ${stamp}`,
    email: `attendance.org.${stamp}@test.test`,
    adminEmail: `attendance.admin.${stamp}@test.test`,
    adminPassword: temporaryPassword,
    adminFullName: 'Attendance Test Admin',
  });

  organizationId = result.organization.id;
  admin = result.admin;

  employee = await createEmployeeWithUser(organizationId, {
    email: `attendance.employee.${stamp}@test.test`,
    password: temporaryPassword,
    employeeCode: 'ATT001',
    fullName: 'Attendance Test Employee',
    managerId: admin.id,
  });

  await changePassword(admin.userId, organizationId, temporaryPassword, permanentPassword);

  await changePassword(employee.userId, organizationId, temporaryPassword, permanentPassword);

  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');

  baseUrl = `http://127.0.0.1:${server.address().port}`;

  adminToken = await login(`attendance.admin.${stamp}@test.test`);
  employeeToken = await login(`attendance.employee.${stamp}@test.test`);
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      });
    });
  }

  if (organizationId) {
    await pool.query('DELETE FROM session_breaks WHERE organization_id = $1', [organizationId]);

    await pool.query('DELETE FROM work_sessions WHERE organization_id = $1', [organizationId]);

    await pool.query('DELETE FROM leave_balances WHERE organization_id = $1', [organizationId]);

    await pool.query('UPDATE employees SET manager_id = NULL WHERE organization_id = $1', [
      organizationId,
    ]);

    await pool.query('DELETE FROM employees WHERE organization_id = $1', [organizationId]);

    await pool.query('DELETE FROM users WHERE organization_id = $1', [organizationId]);

    await pool.query('DELETE FROM leave_types WHERE organization_id = $1', [organizationId]);

    await pool.query('DELETE FROM organizations WHERE id = $1', [organizationId]);
  }

  await pool.end();
});

test('Attendance routes reject requests without authentication', async () => {
  const { response, data } = await api('/api/attendance/state');

  assert.equal(response.status, 401);
  assert.equal(data.message, 'Access denied. No token provided.');
});

test('Employee starts with an idle attendance state', async () => {
  const { response, data } = await api('/api/attendance/state', {
    token: employeeToken,
  });

  assert.equal(response.status, 200);
  assert.equal(data.attendance.state, 'idle');
});

test('Employee can complete the full attendance lifecycle', async () => {
  // Start work.
  const started = await api('/api/attendance/start', {
    method: 'POST',
    token: employeeToken,
  });

  assert.equal(started.response.status, 201);
  assert.ok(started.data.session.id);

  // Verify the session is assigned to an employee workday.
  const sessionResult = await pool.query(
    `SELECT
       ws.id,
       ws.workday_id,
       ew.id AS employee_workday_id,
       ew.cutoff_at,
       ew.hours_rule_mode_snapshot,
       ew.status,
       ew.status_reason,
       ew.needs_manager_review
     FROM work_sessions ws
     JOIN employee_workdays ew
       ON ew.id = ws.workday_id
     WHERE ws.id = $1
       AND ws.organization_id = $2`,
    [started.data.session.id, organizationId]
  );

  assert.equal(sessionResult.rows.length, 1);

  const workday = sessionResult.rows[0];

  assert.ok(workday.workday_id);
  assert.equal(workday.employee_workday_id, workday.workday_id);
  assert.equal(workday.hours_rule_mode_snapshot, 'off');
  assert.equal(workday.cutoff_at, null);
  assert.equal(workday.status, null);
  assert.equal(workday.status_reason, null);
  assert.equal(workday.needs_manager_review, false);

  // Starting work again must be rejected.
  const duplicateStart = await api('/api/attendance/start', {
    method: 'POST',
    token: employeeToken,
  });

  assert.equal(duplicateStart.response.status, 409);
  assert.equal(duplicateStart.data.message, 'You already have an open work session');

  // Start a break.
  const breakStarted = await api('/api/attendance/break/start', {
    method: 'POST',
    token: employeeToken,
  });

  assert.equal(breakStarted.response.status, 201);
  assert.ok(breakStarted.data.break.id);

  // Starting another break must be rejected.
  const duplicateBreak = await api('/api/attendance/break/start', {
    method: 'POST',
    token: employeeToken,
  });

  assert.equal(duplicateBreak.response.status, 409);
  assert.equal(duplicateBreak.data.message, 'A break is already in progress');

  // Current state should be on_break.
  const breakState = await api('/api/attendance/state', {
    token: employeeToken,
  });

  assert.equal(breakState.response.status, 200);
  assert.equal(breakState.data.attendance.state, 'on_break');

  // End break and resume work.
  const breakEnded = await api('/api/attendance/break/end', {
    method: 'POST',
    token: employeeToken,
  });

  assert.equal(breakEnded.response.status, 200);

  // Ending a break again must be rejected.
  const duplicateBreakEnd = await api('/api/attendance/break/end', {
    method: 'POST',
    token: employeeToken,
  });

  assert.equal(duplicateBreakEnd.response.status, 409);

  // End work.
  const ended = await api('/api/attendance/end', {
    method: 'POST',
    token: employeeToken,
  });

  assert.equal(ended.response.status, 200);

  // Ending work again must be rejected.
  const duplicateEnd = await api('/api/attendance/end', {
    method: 'POST',
    token: employeeToken,
  });

  assert.equal(duplicateEnd.response.status, 409);

  // Employee should now be idle.
  const finalState = await api('/api/attendance/state', {
    token: employeeToken,
  });

  assert.equal(finalState.response.status, 200);
  assert.equal(finalState.data.attendance.state, 'idle');

  // Attendance history should contain the completed session.
  const history = await api('/api/attendance/history', {
    token: employeeToken,
  });

  assert.equal(history.response.status, 200);
  assert.ok(history.data.count >= 1);
  assert.ok(history.data.history.some((session) => session.id === started.data.session.id));
});

test('Attendance history rejects invalid filters', async () => {
  const invalidLimit = await api('/api/attendance/history?limit=500', {
    token: employeeToken,
  });

  assert.equal(invalidLimit.response.status, 400);

  const invalidDate = await api('/api/attendance/history?from=not-a-date', {
    token: employeeToken,
  });

  assert.equal(invalidDate.response.status, 400);

  const invalidRange = await api('/api/attendance/history?from=2026-12-10&to=2026-12-01', {
    token: employeeToken,
  });

  assert.equal(invalidRange.response.status, 400);
});

test('HR Admin can access their own attendance state', async () => {
  const { response, data } = await api('/api/attendance/state', {
    token: adminToken,
  });

  assert.equal(response.status, 200);
  assert.equal(data.attendance.state, 'idle');
});
