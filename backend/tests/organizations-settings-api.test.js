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
const tokens = {};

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

  return { response, data: await response.json() };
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
    name: `Settings API Test ${stamp}`,
    email: `settings.org.${stamp}@test.test`,
    adminEmail: `settings.admin.${stamp}@test.test`,
    adminPassword: temporaryPassword,
    adminFullName: 'Settings Test Admin',
  });

  organizationId = result.organization.id;
  admin = result.admin;

  const roleAccounts = [
    { roleName: 'hr_admin', employeeCode: 'SET-HR' },
    { roleName: 'manager', employeeCode: 'SET-MGR' },
    { roleName: 'employee', employeeCode: 'SET-EMP' },
  ];

  const accounts = [
    {
      roleName: 'org_admin',
      email: `settings.admin.${stamp}@test.test`,
      userId: admin.userId,
    },
  ];

  for (const account of roleAccounts) {
    const email = `settings.${account.roleName}.${stamp}@test.test`;

    const employee = await createEmployeeWithUser(organizationId, {
      email,
      password: temporaryPassword,
      roleName: account.roleName,
      employeeCode: `${account.employeeCode}${stamp}`,
      fullName: `Settings ${account.roleName}`,
      managerId: admin.id,
    });

    accounts.push({
      roleName: account.roleName,
      email,
      userId: employee.userId,
    });
  }

  for (const account of accounts) {
    await changePassword(account.userId, organizationId, temporaryPassword, permanentPassword);
  }

  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');

  baseUrl = `http://127.0.0.1:${server.address().port}`;

  for (const account of accounts) {
    tokens[account.roleName] = await login(account.email);
  }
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

test('Organization registration creates default productive-time settings', async () => {
  const { rows } = await pool.query(
    `SELECT hours_rule_mode, default_target_minutes,
            correction_window_days, timezone
       FROM organization_productive_time_settings
      WHERE organization_id = $1`,
    [organizationId]
  );

  assert.equal(rows.length, 1);
  assert.equal(rows[0].hours_rule_mode, 'off');
  assert.equal(rows[0].default_target_minutes, 360);
  assert.equal(rows[0].correction_window_days, 7);
  assert.equal(rows[0].timezone, 'Asia/Kathmandu');
});

test('Settings endpoint rejects unauthenticated requests', async () => {
  const { response, data } = await api('/api/organizations/productive-time-settings');

  assert.equal(response.status, 401);
  assert.equal(data.message, 'Access denied. No token provided.');
});

test('All four organization roles can view productive-time settings', async () => {
  for (const role of ['org_admin', 'hr_admin', 'manager', 'employee']) {
    const { response, data } = await api('/api/organizations/productive-time-settings', {
      token: tokens[role],
    });

    assert.equal(response.status, 200, `${role} could not view settings`);
    assert.equal(data.settings.hoursRuleMode, 'off');
    assert.equal(data.settings.defaultTargetMinutes, 360);
  }
});

test('Only Org Admin can update productive-time settings', async () => {
  const body = {
    hoursRuleMode: 'informational',
    flexibleDayCutoffTime: '03:30',
    workdayBoundary: '04:00',
  };

  for (const role of ['hr_admin', 'manager', 'employee']) {
    const { response } = await api('/api/organizations/productive-time-settings', {
      method: 'PUT',
      token: tokens[role],
      body,
    });

    assert.equal(response.status, 403, `${role} should not update settings`);
  }

  const { response, data } = await api('/api/organizations/productive-time-settings', {
    method: 'PUT',
    token: tokens.org_admin,
    body,
  });

  assert.equal(response.status, 200);
  assert.equal(data.settings.hoursRuleMode, 'informational');
  assert.equal(data.settings.flexibleDayCutoffTime, '03:30:00');
  assert.equal(data.settings.workdayBoundary, '04:00:00');
});

test('Non-off mode rejects a missing flexible cutoff', async () => {
  const { response, data } = await api('/api/organizations/productive-time-settings', {
    method: 'PUT',
    token: tokens.org_admin,
    body: {
      flexibleDayCutoffTime: null,
    },
  });

  assert.equal(response.status, 400);
  assert.match(data.message, /cutoff/i);
});

test('Settings accept a flexible cutoff before the boundary on the following day', async () => {
  const { response, data } = await api('/api/organizations/productive-time-settings', {
    method: 'PUT',
    token: tokens.org_admin,
    body: {
      flexibleDayCutoffTime: '03:30',
      workdayBoundary: '04:00',
      defaultTargetMinutes: 360,
    },
  });

  assert.equal(response.status, 200);
  assert.equal(data.settings.flexibleDayCutoffTime, '03:30:00');
});

test('Settings accept a flexible cutoff after the boundary on the same day', async () => {
  const { response, data } = await api('/api/organizations/productive-time-settings', {
    method: 'PUT',
    token: tokens.org_admin,
    body: {
      flexibleDayCutoffTime: '10:00',
      workdayBoundary: '04:00',
      defaultTargetMinutes: 360,
    },
  });

  assert.equal(response.status, 200);
  assert.equal(data.settings.flexibleDayCutoffTime, '10:00:00');
});

test('Settings reject a flexible cutoff that does not allow the target duration', async () => {
  const { response, data } = await api('/api/organizations/productive-time-settings', {
    method: 'PUT',
    token: tokens.org_admin,
    body: {
      flexibleDayCutoffTime: '04:30',
      workdayBoundary: '04:00',
      defaultTargetMinutes: 360,
    },
  });

  assert.equal(response.status, 400);
  assert.match(data.message, /target duration/i);
});

test('Valid settings updates persist in the database', async () => {
  const { response, data } = await api('/api/organizations/productive-time-settings', {
    method: 'PUT',
    token: tokens.org_admin,
    body: {
      hoursRuleMode: 'required',
      defaultTargetMinutes: 360,
      flexibleDayCutoffTime: '03:30',
      workdayBoundary: '04:00',
      onDutyPolicy: 'full_target',
    },
  });

  assert.equal(response.status, 200);
  assert.equal(data.settings.hoursRuleMode, 'required');
  assert.equal(data.settings.onDutyPolicy, 'full_target');

  const { rows } = await pool.query(
    `SELECT hours_rule_mode, flexible_day_cutoff_time,
            workday_boundary, on_duty_policy
       FROM organization_productive_time_settings
      WHERE organization_id = $1`,
    [organizationId]
  );

  assert.equal(rows[0].hours_rule_mode, 'required');
  assert.equal(rows[0].flexible_day_cutoff_time, '03:30:00');
  assert.equal(rows[0].workday_boundary, '04:00:00');
  assert.equal(rows[0].on_duty_policy, 'full_target');
});
