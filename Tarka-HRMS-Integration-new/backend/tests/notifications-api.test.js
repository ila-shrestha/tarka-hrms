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
  'Notifications API tests must use the isolated test database'
);

const stamp = Date.now();
const temporaryPassword = 'Temporary@123';
const permanentPassword = 'Permanent@456';

let server;
let baseUrl;
let organizationId;

let admin;
let employee;
let outsider;

let employeeToken;
let outsiderToken;

let employeeNotificationId;
let outsiderNotificationId;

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

async function insertNotification(userId, title, isRead = false) {
  const result = await pool.query(
    `INSERT INTO notifications (
       organization_id,
       user_id,
       type,
       title,
       message,
       related_type,
       related_id,
       is_read,
       read_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8,
       CASE WHEN $8 THEN NOW() ELSE NULL END)
     RETURNING id`,
    [
      organizationId,
      userId,
      'test_notification',
      title,
      'This is a test notification.',
      null,
      null,
      isRead,
    ]
  );

  return result.rows[0].id;
}

before(async () => {
  const result = await registerOrganization({
    name: `Notifications API Test ${stamp}`,
    email: `notifications.org.${stamp}@test.test`,
    adminEmail: `notifications.admin.${stamp}@test.test`,
    adminPassword: temporaryPassword,
    adminFullName: 'Notifications Test Admin',
  });

  organizationId = result.organization.id;
  admin = result.admin;

  employee = await createEmployeeWithUser(organizationId, {
    email: `notifications.employee.${stamp}@test.test`,
    password: temporaryPassword,
    employeeCode: 'NOT-EMP',
    fullName: 'Notifications Test Employee',
  });

  outsider = await createEmployeeWithUser(organizationId, {
    email: `notifications.outsider.${stamp}@test.test`,
    password: temporaryPassword,
    employeeCode: 'NOT-OUT',
    fullName: 'Notifications Other Employee',
  });

  for (const user of [admin, employee, outsider]) {
    await changePassword(user.userId, organizationId, temporaryPassword, permanentPassword);
  }

  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');

  baseUrl = `http://127.0.0.1:${server.address().port}`;

  employeeToken = await login(`notifications.employee.${stamp}@test.test`);
  outsiderToken = await login(`notifications.outsider.${stamp}@test.test`);

  // Two unread notifications for the employee.
  employeeNotificationId = await insertNotification(employee.userId, 'Employee notification one');

  await insertNotification(employee.userId, 'Employee notification two');

  // One unread notification belonging to another user.
  outsiderNotificationId = await insertNotification(outsider.userId, 'Outsider notification');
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
    await pool.query(`DELETE FROM notifications WHERE organization_id = $1`, [organizationId]);

    await pool.query(`UPDATE employees SET manager_id = NULL WHERE organization_id = $1`, [
      organizationId,
    ]);

    await pool.query(`DELETE FROM employees WHERE organization_id = $1`, [organizationId]);

    await pool.query(`DELETE FROM users WHERE organization_id = $1`, [organizationId]);

    await pool.query(`DELETE FROM organizations WHERE id = $1`, [organizationId]);
  }

  await pool.end();
});

test('Notifications routes reject requests without authentication', async () => {
  const { response } = await api('/api/notifications');

  assert.equal(response.status, 401);
});

test('Employee can view their own notifications', async () => {
  const { response, data } = await api('/api/notifications', {
    token: employeeToken,
  });

  assert.equal(response.status, 200);
  assert.equal(data.notifications.length, 2);

  assert.ok(data.notifications.every((notification) => notification.userId === employee.userId));
});

test('Employee cannot view another user notifications', async () => {
  const { response, data } = await api('/api/notifications', {
    token: outsiderToken,
  });

  assert.equal(response.status, 200);
  assert.equal(data.notifications.length, 1);

  assert.equal(data.notifications[0].userId, outsider.userId);
});

test('Unread count only includes the logged-in user notifications', async () => {
  const { response, data } = await api('/api/notifications/unread-count', { token: employeeToken });

  assert.equal(response.status, 200);
  assert.equal(data.unreadCount, 2);
});

test('Employee can mark their own notification as read', async () => {
  const { response, data } = await api(`/api/notifications/${employeeNotificationId}/read`, {
    method: 'PATCH',
    token: employeeToken,
  });

  assert.equal(response.status, 200);
  assert.equal(data.notification.isRead, true);
  assert.ok(data.notification.readAt);
});

test('Employee cannot mark another user notification as read', async () => {
  const { response, data } = await api(`/api/notifications/${outsiderNotificationId}/read`, {
    method: 'PATCH',
    token: employeeToken,
  });

  assert.equal(response.status, 404);
  assert.equal(data.message, 'Notification not found.');
});

test('Invalid notification IDs are rejected', async () => {
  const { response } = await api('/api/notifications/abc/read', {
    method: 'PATCH',
    token: employeeToken,
  });

  assert.equal(response.status, 400);
});

test('Invalid pagination values are rejected', async () => {
  const { response } = await api('/api/notifications?limit=500', { token: employeeToken });

  assert.equal(response.status, 400);
});

test('Employee can mark all their unread notifications as read', async () => {
  const { response, data } = await api('/api/notifications/read-all', {
    method: 'PATCH',
    token: employeeToken,
  });

  assert.equal(response.status, 200);
  assert.equal(data.updatedCount, 1);

  const unread = await api('/api/notifications/unread-count', { token: employeeToken });

  assert.equal(unread.response.status, 200);
  assert.equal(unread.data.unreadCount, 0);
});

test('Marking all notifications read does not affect another user', async () => {
  const { response, data } = await api('/api/notifications/unread-count', { token: outsiderToken });

  assert.equal(response.status, 200);
  assert.equal(data.unreadCount, 1);
});
