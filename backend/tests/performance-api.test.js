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
  'Performance API tests must use the isolated test database'
);

const stamp = Date.now();
const temporaryPassword = 'Temporary@123';
const permanentPassword = 'Permanent@456';

let server;
let baseUrl;
let organizationId;

let admin;
let manager;
let employee;
let outsider;

let adminToken;
let managerToken;
let employeeToken;

let cycleId;
let reviewId;

async function api(path, { method = 'GET', token, body } = {}) {
  const headers = {};

  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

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
    name: `Performance API Test ${stamp}`,
    email: `performance.org.${stamp}@test.test`,
    adminEmail: `performance.admin.${stamp}@test.test`,
    adminPassword: temporaryPassword,
    adminFullName: 'Performance Test Admin',
  });

  organizationId = result.organization.id;
  admin = result.admin;

  manager = await createEmployeeWithUser(organizationId, {
    email: `performance.manager.${stamp}@test.test`,
    password: temporaryPassword,
    roleName: 'manager',
    employeeCode: 'PER-MGR',
    fullName: 'Performance Test Manager',
    managerId: admin.id,
  });

  employee = await createEmployeeWithUser(organizationId, {
    email: `performance.employee.${stamp}@test.test`,
    password: temporaryPassword,
    employeeCode: 'PER-EMP',
    fullName: 'Performance Test Employee',
    managerId: manager.id,
  });

  outsider = await createEmployeeWithUser(organizationId, {
    email: `performance.outsider.${stamp}@test.test`,
    password: temporaryPassword,
    employeeCode: 'PER-OUT',
    fullName: 'Performance Other Employee',
    managerId: admin.id,
  });

  for (const user of [admin, manager, employee, outsider]) {
    await changePassword(user.userId, organizationId, temporaryPassword, permanentPassword);
  }

  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');

  baseUrl = `http://127.0.0.1:${server.address().port}`;

  adminToken = await login(`performance.admin.${stamp}@test.test`);
  managerToken = await login(`performance.manager.${stamp}@test.test`);
  employeeToken = await login(`performance.employee.${stamp}@test.test`);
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
    await pool.query(`DELETE FROM feedback WHERE organization_id = $1`, [organizationId]);

    await pool.query(`DELETE FROM performance_reviews WHERE organization_id = $1`, [
      organizationId,
    ]);

    await pool.query(`DELETE FROM review_cycles WHERE organization_id = $1`, [organizationId]);

    await pool.query(`DELETE FROM leave_balances WHERE organization_id = $1`, [organizationId]);

    await pool.query(`UPDATE employees SET manager_id = NULL WHERE organization_id = $1`, [
      organizationId,
    ]);

    await pool.query(`DELETE FROM employees WHERE organization_id = $1`, [organizationId]);

    await pool.query(`DELETE FROM users WHERE organization_id = $1`, [organizationId]);

    await pool.query(`DELETE FROM leave_types WHERE organization_id = $1`, [organizationId]);

    await pool.query(`DELETE FROM organizations WHERE id = $1`, [organizationId]);
  }

  await pool.end();
});

test('Performance routes reject requests without authentication', async () => {
  const { response } = await api('/api/performance/cycles');

  assert.equal(response.status, 401);
});

test('HR Admin can create a review cycle', async () => {
  const { response, data } = await api('/api/performance/cycles', {
    method: 'POST',
    token: adminToken,
    body: {
      name: `Annual Review ${stamp}`,
      startDate: '2026-01-01',
      endDate: '2026-12-31',
    },
  });

  assert.equal(response.status, 200);
  assert.equal(data.data.name, `Annual Review ${stamp}`);

  cycleId = data.data.id;
});

test('Manager cannot create a review cycle', async () => {
  const { response } = await api('/api/performance/cycles', {
    method: 'POST',
    token: managerToken,
    body: {
      name: 'Unauthorized Cycle',
      startDate: '2026-01-01',
      endDate: '2026-12-31',
    },
  });

  assert.equal(response.status, 403);
});

test('Employee can list review cycles', async () => {
  const { response, data } = await api('/api/performance/cycles', {
    token: employeeToken,
  });

  assert.equal(response.status, 200);
  assert.ok(data.data.some((cycle) => cycle.id === cycleId));
});

test('Manager can save a draft review for a direct report', async () => {
  const { response, data } = await api('/api/performance/reviews', {
    method: 'POST',
    token: managerToken,
    body: {
      cycleId,
      employeeId: employee.id,
      rating: 4,
      summary: 'Good performance and consistent teamwork.',
    },
  });

  assert.equal(response.status, 200);
  assert.equal(data.data.status, 'draft');
  assert.equal(data.data.rating, 4);

  reviewId = data.data.id;
});

test('Manager cannot review an employee outside their team', async () => {
  const { response } = await api('/api/performance/reviews', {
    method: 'POST',
    token: managerToken,
    body: {
      cycleId,
      employeeId: outsider.id,
      rating: 3,
      summary: 'Unauthorized review.',
    },
  });

  assert.equal(response.status, 403);
});

test('Employee cannot create performance reviews', async () => {
  const { response } = await api('/api/performance/reviews', {
    method: 'POST',
    token: employeeToken,
    body: {
      cycleId,
      employeeId: outsider.id,
      rating: 3,
      summary: 'Unauthorized.',
    },
  });

  assert.equal(response.status, 403);
});

test('Employee cannot see a draft review', async () => {
  const { response, data } = await api('/api/performance/reviews/me', {
    token: employeeToken,
  });

  assert.equal(response.status, 200);
  assert.ok(!data.data.some((review) => review.id === reviewId));
});

test('Manager can view reviews assigned to them', async () => {
  const { response, data } = await api('/api/performance/reviews/assigned', {
    token: managerToken,
  });

  assert.equal(response.status, 200);
  assert.ok(data.data.some((review) => review.id === reviewId));
});

// test('Manager can submit their draft review', async () => {
//   const { response, data } = await api(`/api/performance/reviews/${reviewId}/submit`, {
//     method: 'POST',
//     token: managerToken,
//   });

//   assert.equal(response.status, 200);
//   assert.equal(data.data.status, 'submitted');
//   assert.ok(data.data.submittedAt);
// });

test('Manager can submit their draft review and employee receives notification', async () => {
  const { response, data } = await api(`/api/performance/reviews/${reviewId}/submit`, {
    method: 'POST',
    token: managerToken,
  });

  assert.equal(response.status, 200);
  assert.equal(data.data.status, 'submitted');
  assert.ok(data.data.submittedAt);

  const notifications = await api('/api/notifications', {
    token: employeeToken,
  });

  assert.equal(notifications.response.status, 200);

  const reviewNotification = notifications.data.notifications.find(
    (notification) =>
      notification.type === 'performance_review_submitted' && notification.relatedId === reviewId
  );

  assert.ok(reviewNotification);
  assert.equal(reviewNotification.title, 'Performance review submitted');
});
test('Employee can view their submitted review', async () => {
  const { response, data } = await api('/api/performance/reviews/me', {
    token: employeeToken,
  });

  assert.equal(response.status, 200);

  const review = data.data.find((item) => item.id === reviewId);

  assert.ok(review);
  assert.equal(review.status, 'submitted');
  assert.equal(review.rating, 4);
});

test('Employee can acknowledge their own review', async () => {
  const { response, data } = await api(`/api/performance/reviews/${reviewId}/acknowledge`, {
    method: 'PATCH',
    token: employeeToken,
  });

  assert.equal(response.status, 200);
  assert.equal(data.data.status, 'acknowledged');
});

test('HR Admin can view organization-wide reviews', async () => {
  const { response, data } = await api('/api/performance/reviews/organization', {
    token: adminToken,
  });

  assert.equal(response.status, 200);
  assert.ok(data.data.some((review) => review.id === reviewId));
});

test('Employee cannot access organization-wide reviews', async () => {
  const { response } = await api('/api/performance/reviews/organization', {
    token: employeeToken,
  });

  assert.equal(response.status, 403);
});

test('Employee can send feedback to another employee', async () => {
  const { response, data } = await api('/api/performance/feedback', {
    method: 'POST',
    token: employeeToken,
    body: {
      toEmployeeId: manager.id,
      category: 'praise',
      message: 'Thank you for your helpful guidance.',
    },
  });

  assert.equal(response.status, 200);
  assert.equal(data.data.category, 'praise');
});

test('Employee can view feedback they received', async () => {
  const { response, data } = await api('/api/performance/feedback/me', {
    token: managerToken,
  });

  assert.equal(response.status, 200);
  assert.ok(data.data.some((feedback) => feedback.fromEmployeeId === employee.id));
});

test('Review cycle can be closed by HR Admin', async () => {
  const { response, data } = await api(`/api/performance/cycles/${cycleId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'closed' },
  });

  assert.equal(response.status, 200);
  assert.equal(data.data.status, 'closed');
});

test('Manager cannot save a review in a closed cycle', async () => {
  const { response } = await api('/api/performance/reviews', {
    method: 'POST',
    token: managerToken,
    body: {
      cycleId,
      employeeId: employee.id,
      rating: 5,
      summary: 'This should not be accepted.',
    },
  });

  assert.equal(response.status, 409);
});
