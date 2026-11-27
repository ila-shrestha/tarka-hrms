import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';

import app from '../src/app.js';
import pool from '../src/config/db.js';
import { registerOrganization } from '../src/modules/organizations/organizations.queries.js';
import { createEmployeeWithUser } from '../src/modules/employees/employees.queries.js';
import { changePassword } from '../src/modules/auth/auth.service.js';

const stamp = Date.now();
const temporaryPassword = 'Temporary@123';
const permanentPassword = 'Permanent@456';

let server;
let baseUrl;
let orgA;
let orgB;
let adminA;
let managerA;
let workerA;
let adminB;
let workerB;
let adminToken;
let managerToken;
let employeeToken;
let adminBToken;

const organizationIds = [];

async function api(path, { method = 'GET', token, body } = {}) {
  const headers = {};

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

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
    body: {
      email,
      password: permanentPassword,
    },
  });

  assert.equal(response.status, 200, `Login failed for ${email}`);

  return data.token;
}

before(async () => {
  // Create two separate organizations.
  const resultA = await registerOrganization({
    name: `API Test Org A ${stamp}`,
    email: `org.a.${stamp}@test.test`,
    adminEmail: `admin.a.${stamp}@test.test`,
    adminPassword: temporaryPassword,
    adminFullName: 'API Admin A',
  });

  const resultB = await registerOrganization({
    name: `API Test Org B ${stamp}`,
    email: `org.b.${stamp}@test.test`,
    adminEmail: `admin.b.${stamp}@test.test`,
    adminPassword: temporaryPassword,
    adminFullName: 'API Admin B',
  });

  orgA = resultA.organization.id;
  orgB = resultB.organization.id;

  adminA = resultA.admin;
  adminB = resultB.admin;

  organizationIds.push(orgA, orgB);

  // Create a manager and an employee in organization A.
  managerA = await createEmployeeWithUser(orgA, {
    email: `manager.a.${stamp}@test.test`,
    password: temporaryPassword,
    roleName: 'manager',
    employeeCode: 'MGR001',
    fullName: 'API Manager A',
    managerId: adminA.id,
  });

  workerA = await createEmployeeWithUser(orgA, {
    email: `worker.a.${stamp}@test.test`,
    password: temporaryPassword,
    employeeCode: 'EMP001',
    fullName: 'API Worker A',
    managerId: managerA.id,
  });

  // Create an employee in organization B.
  workerB = await createEmployeeWithUser(orgB, {
    email: `worker.b.${stamp}@test.test`,
    password: temporaryPassword,
    employeeCode: 'EMP001',
    fullName: 'API Worker B',
  });

  // Change seeded accounts' temporary passwords.
  for (const user of [adminA, adminB, managerA, workerA, workerB]) {
    const organizationId = user === adminA || user === managerA || user === workerA ? orgA : orgB;
    await changePassword(user.userId, organizationId, temporaryPassword, permanentPassword);
  }

  // Start Express on an available temporary port.
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');

  baseUrl = `http://127.0.0.1:${server.address().port}`;

  // Obtain real JWTs through the login API.
  adminToken = await login(`admin.a.${stamp}@test.test`);
  adminBToken = await login(`admin.b.${stamp}@test.test`);
  managerToken = await login(`manager.a.${stamp}@test.test`);
  employeeToken = await login(`worker.a.${stamp}@test.test`);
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

  if (organizationIds.length > 0) {
    await pool.query('DELETE FROM leave_balances WHERE organization_id = ANY($1::int[])', [
      organizationIds,
    ]);

    await pool.query(
      'UPDATE employees SET manager_id = NULL WHERE organization_id = ANY($1::int[])',
      [organizationIds]
    );

    await pool.query('DELETE FROM employees WHERE organization_id = ANY($1::int[])', [
      organizationIds,
    ]);

    await pool.query('DELETE FROM users WHERE organization_id = ANY($1::int[])', [organizationIds]);

    await pool.query('DELETE FROM leave_types WHERE organization_id = ANY($1::int[])', [
      organizationIds,
    ]);

    await pool.query('DELETE FROM organizations WHERE id = ANY($1::int[])', [organizationIds]);
  }

  await pool.end();
});

test('employee routes reject requests without authentication', async () => {
  const { response, data } = await api('/api/employees');

  assert.equal(response.status, 401);
  assert.equal(data.message, 'Access denied. No token provided.');
});

test('HR Admin can list employees in their organization', async () => {
  const { response, data } = await api('/api/employees', {
    token: adminToken,
  });

  assert.equal(response.status, 200);
  assert.ok(Array.isArray(data.employees));

  assert.ok(data.employees.some((employee) => employee.id === workerA.id));
});

test('HR Admin can create an employee with a temporary password', async () => {
  const email = `new.employee.${stamp}@test.test`;

  const { response, data } = await api('/api/employees', {
    method: 'POST',
    token: adminToken,
    body: {
      email,
      password: temporaryPassword,
      employeeCode: 'NEW001',
      fullName: 'New API Employee',
      department: 'Engineering',
      jobTitle: 'Developer',
    },
  });

  assert.equal(response.status, 201);
  assert.equal(data.message, 'Employee created successfully');
  assert.equal(data.mustChangePassword, true);
  assert.equal(data.employee.fullName, 'New API Employee');
  assert.equal(data.employee.role, 'employee');

  // Log in using the temporary password.
  const temporaryLogin = await api('/api/auth/login', {
    method: 'POST',
    body: {
      email,
      password: temporaryPassword,
    },
  });

  assert.equal(temporaryLogin.response.status, 200);
  assert.equal(temporaryLogin.data.user.mustChangePassword, true);

  const temporaryToken = temporaryLogin.data.token;

  // Temporary-password users cannot access employee routes yet.
  const blockedProfile = await api('/api/employees/me', {
    token: temporaryToken,
  });

  assert.equal(blockedProfile.response.status, 403);
  assert.equal(blockedProfile.data.mustChangePassword, true);

  // Change the temporary password.
  const changedPassword = await api('/api/auth/change-password', {
    method: 'POST',
    token: temporaryToken,
    body: {
      currentPassword: temporaryPassword,
      newPassword: permanentPassword,
    },
  });

  assert.equal(changedPassword.response.status, 200);
  assert.equal(changedPassword.data.mustChangePassword, false);

  // Log in again with the permanent password.
  const permanentToken = await login(email);

  const profile = await api('/api/employees/me', {
    token: permanentToken,
  });

  assert.equal(profile.response.status, 200);
  assert.equal(profile.data.employee.email, email);
});

test('HR Admin cannot choose a different role when creating an employee', async () => {
  const email = `invalid.role.${stamp}@test.test`;

  const { response, data } = await api('/api/employees', {
    method: 'POST',
    token: adminToken,
    body: {
      email,
      password: temporaryPassword,
      employeeCode: 'BAD001',
      fullName: 'Invalid Role Employee',
      roleName: 'manager',
    },
  });

  assert.equal(response.status, 400);
  assert.match(data.message, /Unsupported fields/);
});

test('Employee can access their own profile but cannot list employees', async () => {
  const profile = await api('/api/employees/me', {
    token: employeeToken,
  });

  assert.equal(profile.response.status, 200);
  assert.equal(profile.data.employee.id, workerA.id);

  const list = await api('/api/employees', {
    token: employeeToken,
  });

  assert.equal(list.response.status, 403);

  const anotherEmployee = await api(`/api/employees/${managerA.id}`, {
    token: employeeToken,
  });

  assert.equal(anotherEmployee.response.status, 403);
});

test('Manager can view their team but cannot list all employees', async () => {
  const team = await api('/api/employees/team', {
    token: managerToken,
  });

  assert.equal(team.response.status, 200);
  assert.ok(Array.isArray(team.data.employees));
  assert.ok(team.data.employees.some((employee) => employee.id === workerA.id));

  const list = await api('/api/employees', {
    token: managerToken,
  });

  assert.equal(list.response.status, 403);

  const anotherEmployee = await api(`/api/employees/${workerA.id}`, {
    token: managerToken,
  });

  assert.equal(anotherEmployee.response.status, 403);
});

test('HR Admin cannot access employees from another organization', async () => {
  const { response, data } = await api(`/api/employees/${workerB.id}`, { token: adminToken });

  assert.equal(response.status, 404);
  assert.equal(data.message, 'Employee not found');
});

test('HR Admin employee list contains only their own organization', async () => {
  const { response, data } = await api('/api/employees', {
    token: adminToken,
  });

  assert.equal(response.status, 200);

  const employeeIds = data.employees.map((employee) => employee.id);

  assert.ok(employeeIds.includes(workerA.id));
  assert.ok(!employeeIds.includes(workerB.id));

  const { response: responseB, data: dataB } = await api('/api/employees', {
    token: adminBToken,
  });

  assert.equal(responseB.status, 200);

  const employeeIdsB = dataB.employees.map((employee) => employee.id);

  assert.ok(employeeIdsB.includes(workerB.id));
  assert.ok(!employeeIdsB.includes(workerA.id));
});

test('HR Admin can update an employee in their organization', async () => {
  const { response, data } = await api(`/api/employees/${workerA.id}`, {
    method: 'PATCH',
    token: adminToken,
    body: {
      department: 'Quality Assurance',
      jobTitle: 'QA Engineer',
    },
  });

  assert.equal(response.status, 200);
  assert.equal(data.employee.department, 'Quality Assurance');
  assert.equal(data.employee.jobTitle, 'QA Engineer');
});

test('HR Admin can deactivate an employee without deleting their record', async () => {
  const { response, data } = await api(`/api/employees/${workerB.id}`, {
    method: 'DELETE',
    token: adminBToken,
  });

  assert.equal(response.status, 200);

  const employee = await api(`/api/employees/${workerB.id}`, {
    token: adminBToken,
  });

  assert.equal(employee.response.status, 200);
  assert.equal(employee.data.employee.status, 'inactive');
});
test('HR Admin cannot update unsupported employee fields', async () => {
  const { response, data } = await api(`/api/employees/${workerA.id}`, {
    method: 'PATCH',
    token: adminToken,
    body: {
      roleName: 'manager',
    },
  });

  assert.equal(response.status, 400);
  assert.match(data.message, /Unsupported fields/);
});

test('Employee API rejects an invalid employee ID', async () => {
  const { response } = await api('/api/employees/invalid-id', {
    token: adminToken,
  });

  assert.equal(response.status, 400);
});

test('Employee API rejects an empty update body', async () => {
  const { response, data } = await api(`/api/employees/${workerA.id}`, {
    method: 'PATCH',
    token: adminToken,
    body: {},
  });

  assert.equal(response.status, 400);
  assert.ok(data.message);
});
