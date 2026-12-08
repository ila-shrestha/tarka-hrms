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
  'API tests must use the isolated test database'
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
let outsiderToken;

let taskId;
let assignmentId;
let outsiderAssignmentId;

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
    name: `Tasks API Test ${stamp}`,
    email: `tasks.org.${stamp}@test.test`,
    adminEmail: `tasks.admin.${stamp}@test.test`,
    adminPassword: temporaryPassword,
    adminFullName: 'Tasks Test Admin',
  });

  organizationId = result.organization.id;
  admin = result.admin;

  manager = await createEmployeeWithUser(organizationId, {
    email: `tasks.manager.${stamp}@test.test`,
    password: temporaryPassword,
    roleName: 'manager',
    employeeCode: 'TSK-MGR',
    fullName: 'Tasks Test Manager',
    managerId: admin.id,
  });

  employee = await createEmployeeWithUser(organizationId, {
    email: `tasks.employee.${stamp}@test.test`,
    password: temporaryPassword,
    employeeCode: 'TSK-EMP',
    fullName: 'Tasks Test Employee',
    managerId: manager.id,
  });

  outsider = await createEmployeeWithUser(organizationId, {
    email: `tasks.outsider.${stamp}@test.test`,
    password: temporaryPassword,
    employeeCode: 'TSK-OUT',
    fullName: 'Tasks Other Employee',
    managerId: admin.id,
  });

  for (const user of [admin, manager, employee, outsider]) {
    await changePassword(user.userId, organizationId, temporaryPassword, permanentPassword);
  }

  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');

  baseUrl = `http://127.0.0.1:${server.address().port}`;

  adminToken = await login(`tasks.admin.${stamp}@test.test`);
  managerToken = await login(`tasks.manager.${stamp}@test.test`);
  employeeToken = await login(`tasks.employee.${stamp}@test.test`);
  outsiderToken = await login(`tasks.outsider.${stamp}@test.test`);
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
    // Delete task history before assignments and tasks.
    await pool.query(`DELETE FROM notifications WHERE organization_id = $1`, [organizationId]);

    await pool.query(`DELETE FROM task_status_history WHERE organization_id = $1`, [
      organizationId,
    ]);

    await pool.query(`DELETE FROM task_assignments WHERE organization_id = $1`, [organizationId]);

    await pool.query(`DELETE FROM tasks WHERE organization_id = $1`, [organizationId]);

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

test('Task routes reject requests without authentication', async () => {
  const { response, data } = await api('/api/tasks/mine');

  assert.equal(response.status, 401);
  assert.equal(data.message, 'Access denied. No token provided.');
});

test('Manager cannot assign a task to someone outside their team', async () => {
  const { response, data } = await api('/api/tasks', {
    method: 'POST',
    token: managerToken,
    body: {
      title: 'Unauthorized assignment',
      employeeIds: [outsider.id],
    },
  });

  assert.equal(response.status, 403);
  assert.match(data.message, /direct reports/i);
});

test('Manager can create a task and assign a direct report', async () => {
  const { response, data } = await api('/api/tasks', {
    method: 'POST',
    token: managerToken,
    body: {
      title: 'Prepare project report',
      description: 'Prepare the weekly project report',
      priority: 'high',
      dueDate: '2026-12-20',
      employeeIds: [employee.id],
    },
  });

  assert.equal(response.status, 201);
  assert.equal(data.task.title, 'Prepare project report');
  assert.equal(data.task.priority, 'high');
  assert.equal(data.task.assignments.length, 1);
  assert.equal(data.task.assignments[0].employeeId, employee.id);

  taskId = data.task.id;
  assignmentId = data.task.assignments[0].id;
});

test('Employee receives a notification when a task is assigned', async () => {
  const { response, data } = await api('/api/notifications', {
    token: employeeToken,
  });

  assert.equal(response.status, 200);

  const notification = data.notifications.find(
    (item) => item.relatedType === 'task' && item.relatedId === taskId
  );

  assert.ok(notification, 'Task assignment notification should exist');
  assert.equal(notification.type, 'task_assigned');
  assert.equal(notification.title, 'New task assigned');
  assert.match(notification.message, /Prepare project report/);
  assert.equal(notification.isRead, false);
});

test('Employee receives a notification when added to an existing task', async () => {
  const assigned = await api(`/api/tasks/${taskId}/assignments`, {
    method: 'POST',
    token: adminToken,
    body: {
      employeeIds: [outsider.id],
    },
  });

  assert.equal(assigned.response.status, 201);

  const { response, data } = await api('/api/notifications', {
    token: outsiderToken,
  });

  assert.equal(response.status, 200);

  const notification = data.notifications.find(
    (item) => item.relatedType === 'task' && item.relatedId === taskId
  );

  assert.ok(notification, 'New assignee should receive a task notification');
  assert.equal(notification.type, 'task_assigned');
  assert.equal(notification.title, 'New task assigned');
  assert.match(notification.message, /Prepare project report/);
  assert.equal(notification.isRead, false);
});

test('Employee can view their assigned tasks', async () => {
  const { response, data } = await api('/api/tasks/mine', {
    token: employeeToken,
  });

  assert.equal(response.status, 200);
  assert.ok(data.tasks.some((task) => task.taskId === taskId));
});

test('Employee can update their task status', async () => {
  const { response, data } = await api(`/api/tasks/assignments/${assignmentId}/status`, {
    method: 'PATCH',
    token: employeeToken,
    body: { status: 'in_progress' },
  });

  assert.equal(response.status, 200);
  assert.equal(data.assignment.status, 'in_progress');
});

test('HR Admin can view and update their own task assignment', async () => {
  const created = await api('/api/tasks', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'HR Admin self-service task',
      employeeIds: [admin.id],
    },
  });

  assert.equal(created.response.status, 201);

  const assignment = created.data.task.assignments[0];

  const tasks = await api('/api/tasks/mine', {
    token: adminToken,
  });

  assert.equal(tasks.response.status, 200);
  assert.ok(tasks.data.tasks.some((task) => task.taskId === created.data.task.id));

  const updated = await api(`/api/tasks/assignments/${assignment.id}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'in_progress' },
  });

  assert.equal(updated.response.status, 200);
  assert.equal(updated.data.assignment.status, 'in_progress');
});

test('Manager can view and update their own task assignment', async () => {
  const created = await api('/api/tasks', {
    method: 'POST',
    token: managerToken,
    body: {
      title: 'Manager self-service task',
      employeeIds: [manager.id],
    },
  });

  assert.equal(created.response.status, 201);

  const assignment = created.data.task.assignments[0];

  const tasks = await api('/api/tasks/mine', {
    token: managerToken,
  });

  assert.equal(tasks.response.status, 200);
  assert.ok(tasks.data.tasks.some((task) => task.taskId === created.data.task.id));

  const updated = await api(`/api/tasks/assignments/${assignment.id}/status`, {
    method: 'PATCH',
    token: managerToken,
    body: { status: 'in_progress' },
  });

  assert.equal(updated.response.status, 200);
  assert.equal(updated.data.assignment.status, 'in_progress');
});

test('Database automatically records task status history', async () => {
  const { response, data } = await api(`/api/tasks/assignments/${assignmentId}/history`, {
    token: employeeToken,
  });

  assert.equal(response.status, 200);
  assert.ok(data.count >= 2);
  assert.equal(data.history.at(-1).newStatus, 'in_progress');
});

test('Employee cannot update another employee task', async () => {
  const created = await api('/api/tasks', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Other employee task',
      employeeIds: [outsider.id],
    },
  });

  assert.equal(created.response.status, 201);
  outsiderAssignmentId = created.data.task.assignments[0].id;

  const { response } = await api(`/api/tasks/assignments/${outsiderAssignmentId}/status`, {
    method: 'PATCH',
    token: employeeToken,
    body: { status: 'done' },
  });

  assert.equal(response.status, 404);
});

test('Manager can view their team task progress', async () => {
  const { response, data } = await api('/api/tasks/progress', {
    token: managerToken,
  });

  assert.equal(response.status, 200);
  assert.ok(data.tasks.some((task) => task.taskId === taskId));
});

test('HR Admin can view organization task progress', async () => {
  const { response, data } = await api('/api/tasks/progress', {
    token: adminToken,
  });

  assert.equal(response.status, 200);
  assert.ok(data.tasks.some((task) => task.taskId === taskId));
});

test('HR Admin can view task assignees and edit task details', async () => {
  const assignees = await api(`/api/tasks/${taskId}/assignees`, {
    token: adminToken,
  });

  assert.equal(assignees.response.status, 200);
  assert.ok(assignees.data.assignees.some((item) => item.employeeId === employee.id));

  const updated = await api(`/api/tasks/${taskId}`, {
    method: 'PATCH',
    token: adminToken,
    body: { priority: 'low' },
  });

  assert.equal(updated.response.status, 200);
  assert.equal(updated.data.task.priority, 'low');
});

test('Manager cannot manage a task created by HR Admin', async () => {
  const created = await api('/api/tasks', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Admin-owned task',
      employeeIds: [employee.id],
    },
  });

  assert.equal(created.response.status, 201);

  const otherTaskId = created.data.task.id;

  const edited = await api(`/api/tasks/${otherTaskId}`, {
    method: 'PATCH',
    token: managerToken,
    body: { title: 'Unauthorized manager edit' },
  });

  assert.equal(edited.response.status, 403);

  const assignees = await api(`/api/tasks/${otherTaskId}/assignees`, {
    token: managerToken,
  });

  assert.equal(assignees.response.status, 403);
});

test('Employee cannot create or manage tasks', async () => {
  const created = await api('/api/tasks', {
    method: 'POST',
    token: employeeToken,
    body: {
      title: 'Unauthorized task',
      employeeIds: [],
    },
  });

  assert.equal(created.response.status, 403);

  const edited = await api(`/api/tasks/${taskId}`, {
    method: 'PATCH',
    token: employeeToken,
    body: { title: 'Unauthorized edit' },
  });

  assert.equal(edited.response.status, 403);
});
