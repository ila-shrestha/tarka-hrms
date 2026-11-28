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
  'Reports API tests must use the isolated test database'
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

let managerTaskEmployeeId;
let adminTaskOutsiderId;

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
    name: `Reports API Test ${stamp}`,
    email: `reports.org.${stamp}@test.test`,
    adminEmail: `reports.admin.${stamp}@test.test`,
    adminPassword: temporaryPassword,
    adminFullName: 'Reports Test Admin',
  });

  organizationId = result.organization.id;
  admin = result.admin;

  manager = await createEmployeeWithUser(organizationId, {
    email: `reports.manager.${stamp}@test.test`,
    password: temporaryPassword,
    roleName: 'manager',
    employeeCode: 'RPT-MGR',
    fullName: 'Reports Test Manager',
    managerId: admin.id,
    department: 'Engineering',
  });

  employee = await createEmployeeWithUser(organizationId, {
    email: `reports.employee.${stamp}@test.test`,
    password: temporaryPassword,
    employeeCode: 'RPT-EMP',
    fullName: 'Reports Team Employee',
    managerId: manager.id,
    department: 'Engineering',
  });

  outsider = await createEmployeeWithUser(organizationId, {
    email: `reports.outsider.${stamp}@test.test`,
    password: temporaryPassword,
    employeeCode: 'RPT-OUT',
    fullName: 'Reports Other Employee',
    managerId: admin.id,
    department: 'Sales',
  });

  for (const user of [admin, manager, employee, outsider]) {
    await changePassword(user.userId, organizationId, temporaryPassword, permanentPassword);
  }

  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');

  baseUrl = `http://127.0.0.1:${server.address().port}`;

  adminToken = await login(`reports.admin.${stamp}@test.test`);
  managerToken = await login(`reports.manager.${stamp}@test.test`);
  employeeToken = await login(`reports.employee.${stamp}@test.test`);

  // Create one task for the manager's direct report.
  const managerTask = await api('/api/tasks', {
    method: 'POST',
    token: managerToken,
    body: {
      title: 'Manager team report task',
      employeeIds: [employee.id],
    },
  });

  assert.equal(managerTask.response.status, 201);
  managerTaskEmployeeId = managerTask.data.task.assignments[0].employeeId;

  // Create another task for an employee outside the manager's team.
  const adminTask = await api('/api/tasks', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Other team report task',
      employeeIds: [outsider.id],
    },
  });

  assert.equal(adminTask.response.status, 201);
  adminTaskOutsiderId = adminTask.data.task.assignments[0].employeeId;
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

test('Reports routes reject requests without authentication', async () => {
  const { response, data } = await api('/api/reports/headcount');

  assert.equal(response.status, 401);
  assert.equal(data.message, 'Access denied. No token provided.');
});

test('HR Admin can view organization headcount', async () => {
  const { response, data } = await api('/api/reports/headcount', {
    token: adminToken,
  });

  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.ok(Array.isArray(data.data));

  const engineering = data.data.find((item) => item.department === 'Engineering');
  assert.ok(engineering);
  assert.equal(Number(engineering.totalEmployees), 2);
});

test('Manager cannot view organization-wide headcount', async () => {
  const { response } = await api('/api/reports/headcount', {
    token: managerToken,
  });

  assert.equal(response.status, 403);
});

test('Employee cannot access management reports', async () => {
  const { response } = await api('/api/reports/tasks', {
    token: employeeToken,
  });

  assert.equal(response.status, 403);
});

test('HR Admin can view task completion for the whole organization', async () => {
  const { response, data } = await api('/api/reports/tasks', {
    token: adminToken,
  });

  assert.equal(response.status, 200);
  assert.ok(Array.isArray(data.data.employees));

  const employeeIds = data.data.employees.map((item) => item.employeeId);

  assert.ok(employeeIds.includes(managerTaskEmployeeId));
  assert.ok(employeeIds.includes(adminTaskOutsiderId));
  assert.ok(data.data.overall);
});

test('Manager sees task completion only for direct reports', async () => {
  const { response, data } = await api('/api/reports/tasks', {
    token: managerToken,
  });

  assert.equal(response.status, 200);
  assert.ok(Array.isArray(data.data.employees));

  const employeeIds = data.data.employees.map((item) => item.employeeId);

  assert.ok(employeeIds.includes(managerTaskEmployeeId));
  assert.ok(!employeeIds.includes(adminTaskOutsiderId));
  assert.equal(data.data.overall, null);
});

test('Manager can access monthly hours for their team', async () => {
  const { response, data } = await api('/api/reports/hours?month=2026-11-01', {
    token: managerToken,
  });

  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.ok(Array.isArray(data.data));
});

test('Manager can access leave usage for their team', async () => {
  const { response, data } = await api('/api/reports/leaves?year=2026', {
    token: managerToken,
  });

  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.ok(Array.isArray(data.data));
});

test('Manager can access performance summaries for their team', async () => {
  const { response, data } = await api('/api/reports/performance', {
    token: managerToken,
  });

  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.ok(Array.isArray(data.data));
});

test('Manager cannot view organization-wide rating reports', async () => {
  const { response } = await api('/api/reports/ratings', {
    token: managerToken,
  });

  assert.equal(response.status, 403);
});

test('HR Admin can view organization-wide rating reports', async () => {
  const { response, data } = await api('/api/reports/ratings', {
    token: adminToken,
  });

  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.ok(Array.isArray(data.data));
});
