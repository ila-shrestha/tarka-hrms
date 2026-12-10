import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import jwt from 'jsonwebtoken';

import app from '../src/app.js';
import pool from '../src/config/db.js';
import { hashPassword } from '../src/utils/password.js';

const stamp = Date.now();
const password = 'PlatformAdmin@123';

let server;
let baseUrl;
let activeAdminId;
let inactiveAdminId;
let platformAdminToken;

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

before(async () => {
  const passwordHash = await hashPassword(password);

  const active = await pool.query(
    `INSERT INTO platform_admins (full_name, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id`,
    ['Test Platform Admin', `platform.${stamp}@test.test`, passwordHash]
  );

  activeAdminId = active.rows[0].id;

  const inactive = await pool.query(
    `INSERT INTO platform_admins
       (full_name, email, password_hash, is_active)
     VALUES ($1, $2, $3, FALSE)
     RETURNING id`,
    ['Inactive Platform Admin', `inactive.${stamp}@test.test`, passwordHash]
  );

  inactiveAdminId = inactive.rows[0].id;

  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');

  baseUrl = `http://127.0.0.1:${server.address().port}`;

  const login = await api('/api/admin/auth/login', {
    method: 'POST',
    body: {
      email: `platform.${stamp}@test.test`,
      password,
    },
  });

  assert.equal(login.response.status, 200, 'Platform Admin login failed');
  platformAdminToken = login.data.token;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }

  const ids = [activeAdminId, inactiveAdminId].filter(Boolean);

  if (ids.length) {
    await pool.query('DELETE FROM platform_admins WHERE id = ANY($1::int[])', [ids]);
  }

  await pool.end();
});

test('Platform Admin can log in with valid credentials', async () => {
  const { response, data } = await api('/api/admin/auth/login', {
    method: 'POST',
    body: {
      email: `platform.${stamp}@test.test`,
      password,
    },
  });

  assert.equal(response.status, 200);
  assert.equal(data.admin.id, activeAdminId);
  assert.equal(data.admin.mustChangePassword, true);
  assert.ok(data.token);
});

test('Platform Admin login rejects an incorrect password', async () => {
  const { response, data } = await api('/api/admin/auth/login', {
    method: 'POST',
    body: {
      email: `platform.${stamp}@test.test`,
      password: 'WrongPassword@123',
    },
  });

  assert.equal(response.status, 401);
  assert.equal(data.message, 'Invalid email or password');
});

test('Inactive Platform Admin cannot log in', async () => {
  const { response, data } = await api('/api/admin/auth/login', {
    method: 'POST',
    body: {
      email: `inactive.${stamp}@test.test`,
      password,
    },
  });

  assert.equal(response.status, 401);
  assert.equal(data.message, 'Invalid email or password');
});

test('Company JWT cannot access Platform Admin endpoints', async () => {
  const companyToken = jwt.sign(
    { userId: 1, organizationId: 1, role: 'hr_admin' },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  const { response } = await api('/api/admin/auth/me', {
    token: companyToken,
  });

  assert.equal(response.status, 401);
});

test('Temporary-password Platform Admin cannot access profile', async () => {
  const { response, data } = await api('/api/admin/auth/me', {
    token: platformAdminToken,
  });

  assert.equal(response.status, 403);
  assert.equal(data.mustChangePassword, true);
});
