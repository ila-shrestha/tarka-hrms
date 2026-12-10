import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';

import app from '../src/app.js';
import pool from '../src/config/db.js';
import { hashPassword } from '../src/utils/password.js';

const stamp = Date.now();
const password = 'PlatformAdmin@123';
const newPassword = 'NewPlatformAdmin@123';

let server;
let baseUrl;
let platformAdminId;
let platformAdminToken;
let organizationId;

async function api(path, { method = 'GET', token, body } = {}) {
  const headers = {};

  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  return { response, data: await response.json() };
}

const organizationPayload = {
  name: `Test Organization ${stamp}`,
  email: `org.${stamp}@test.test`,
  adminEmail: `hr.${stamp}@test.test`,
  adminPassword: 'InitialHRAdmin@123',
  adminFullName: 'Test HR Admin',
  adminEmployeeCode: 'ADM001',
  leaveTypes: [
    {
      name: 'Annual Leave',
      daysPerYear: 18,
      isPaid: true,
    },
  ],
};

before(async () => {
  const passwordHash = await hashPassword(password);

  const result = await pool.query(
    `INSERT INTO platform_admins (full_name, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id`,
    ['Test Platform Admin', `platform.org.${stamp}@test.test`, passwordHash]
  );

  platformAdminId = result.rows[0].id;

  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');

  baseUrl = `http://127.0.0.1:${server.address().port}`;

  const login = await api('/api/admin/auth/login', {
    method: 'POST',
    body: {
      email: `platform.org.${stamp}@test.test`,
      password,
    },
  });

  assert.equal(login.response.status, 200);
  platformAdminToken = login.data.token;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }

  if (organizationId) {
    await pool.query('DELETE FROM leave_balances WHERE organization_id = $1', [organizationId]);

    await pool.query('DELETE FROM employees WHERE organization_id = $1', [organizationId]);

    await pool.query('DELETE FROM users WHERE organization_id = $1', [organizationId]);

    await pool.query('DELETE FROM leave_types WHERE organization_id = $1', [organizationId]);

    await pool.query('DELETE FROM organizations WHERE id = $1', [organizationId]);
  }

  if (platformAdminId) {
    await pool.query('DELETE FROM platform_admins WHERE id = $1', [platformAdminId]);
  }

  await pool.end();
});

test('Unauthenticated user cannot create an organization', async () => {
  const { response } = await api('/api/admin/organizations', {
    method: 'POST',
    body: organizationPayload,
  });

  assert.equal(response.status, 401);
});

test('Temporary-password Platform Admin cannot create an organization', async () => {
  const { response, data } = await api('/api/admin/organizations', {
    method: 'POST',
    token: platformAdminToken,
    body: organizationPayload,
  });

  assert.equal(response.status, 403);
  assert.equal(data.mustChangePassword, true);
});

test('Temporary-password Platform Admin cannot access profile', async () => {
  const { response, data } = await api('/api/admin/auth/me', {
    token: platformAdminToken,
  });

  assert.equal(response.status, 403);
  assert.equal(data.mustChangePassword, true);
});
test('Platform Admin can create organization after changing temporary password', async () => {
  const change = await api('/api/admin/auth/change-password', {
    method: 'POST',
    token: platformAdminToken,
    body: {
      currentPassword: password,
      newPassword,
    },
  });

  assert.equal(change.response.status, 200);
  assert.equal(change.data.mustChangePassword, false);

  const profile = await api('/api/admin/auth/me', {
    token: platformAdminToken,
  });

  assert.equal(profile.response.status, 200);

  const { response, data } = await api('/api/admin/organizations', {
    method: 'POST',
    token: platformAdminToken,
    body: organizationPayload,
  });

  assert.equal(response.status, 201);

  organizationId = data.organization.id;

  assert.equal(data.organization.name, organizationPayload.name);
  assert.equal(data.organization.createdByPlatformAdminId, platformAdminId);

  assert.equal(data.admin.role, 'hr_admin');

  const admin = await pool.query(
    `SELECT users.id, users.email, users.must_change_password,
            roles.name AS role
       FROM users
       JOIN roles ON roles.id = users.role_id
       WHERE users.email = $1 AND users.organization_id = $2`,
    [organizationPayload.adminEmail.toLowerCase(), organizationId]
  );

  assert.equal(admin.rows.length, 1);
  assert.equal(admin.rows[0].role, 'hr_admin');
  assert.equal(admin.rows[0].email, organizationPayload.adminEmail.toLowerCase());
  assert.equal(admin.rows[0].must_change_password, true);

  const leaveTypes = await pool.query('SELECT * FROM leave_types WHERE organization_id = $1', [
    organizationId,
  ]);

  assert.equal(leaveTypes.rows.length, 1);
  assert.equal(leaveTypes.rows[0].name, 'Annual Leave');
});
test('Duplicate organization creation is rejected', async () => {
  const { response, data } = await api('/api/admin/organizations', {
    method: 'POST',
    token: platformAdminToken,
    body: organizationPayload,
  });

  assert.equal(response.status, 409);
  assert.equal(data.message, 'Organization or account email already exists');
});
