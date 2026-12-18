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
let hrAdminA;
let hrAdminB;
let hrAdminToken;
let hrAdminBToken;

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

  hrAdminA = await createEmployeeWithUser(orgA, {
    email: `hr.admin.a.${stamp}@test.test`,
    password: temporaryPassword,
    roleName: 'hr_admin',
    employeeCode: 'HR001',
    fullName: 'API HR Admin A',
    managerId: adminA.id,
  });

  hrAdminB = await createEmployeeWithUser(orgB, {
    email: `hr.admin.b.${stamp}@test.test`,
    password: temporaryPassword,
    roleName: 'hr_admin',
    employeeCode: 'HR001',
    fullName: 'API HR Admin B',
    managerId: adminB.id,
  });

  // Change seeded accounts' temporary passwords.

  for (const user of [adminA, adminB, hrAdminA, hrAdminB, managerA, workerA, workerB]) {
    const organizationId = [adminA, hrAdminA, managerA, workerA].includes(user) ? orgA : orgB;

    await changePassword(user.userId, organizationId, temporaryPassword, permanentPassword);
  }
  // Start Express on an available temporary port.
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');

  baseUrl = `http://127.0.0.1:${server.address().port}`;

  // Obtain real JWTs through the login API.
  adminToken = await login(`admin.a.${stamp}@test.test`);
  adminBToken = await login(`admin.b.${stamp}@test.test`);

  hrAdminToken = await login(`hr.admin.a.${stamp}@test.test`);
  hrAdminBToken = await login(`hr.admin.b.${stamp}@test.test`);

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
    token: hrAdminToken,
  });

  assert.equal(response.status, 200);
  assert.ok(Array.isArray(data.employees));

  assert.ok(data.employees.some((employee) => employee.id === workerA.id));
});

test('HR Admin can create an employee with a temporary password', async () => {
  const email = `new.employee.${stamp}@test.test`;

  const { response, data } = await api('/api/employees', {
    method: 'POST',
    token: hrAdminToken,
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
    token: hrAdminToken,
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

test('HR Admin cannot create another HR Admin', async () => {
  const { response } = await api('/api/employees/hr-admins', {
    method: 'POST',
    token: hrAdminToken,
    body: {
      email: `forbidden.hr.${stamp}@test.test`,
      password: temporaryPassword,
      employeeCode: 'HR002',
      fullName: 'Forbidden HR Admin',
    },
  });

  assert.equal(response.status, 403);
});

test('Org Admin can create an HR Admin', async () => {
  const { response, data } = await api('/api/employees/hr-admins', {
    method: 'POST',
    token: adminToken,
    body: {
      email: `created.hr.${stamp}@test.test`,
      password: temporaryPassword,
      employeeCode: 'HR003',
      fullName: 'Created HR Admin',
    },
  });

  assert.equal(response.status, 201);
  assert.equal(data.employee.role, 'hr_admin');
  assert.equal(data.mustChangePassword, true);
});

test('Org Admin can create a Manager', async () => {
  const { response, data } = await api('/api/employees/managers', {
    method: 'POST',
    token: adminToken,
    body: {
      email: `created.manager.${stamp}@test.test`,
      password: temporaryPassword,
      employeeCode: 'MGR002',
      fullName: 'Created Manager',
      jobTitle: 'Team Lead',
    },
  });

  assert.equal(response.status, 201);
  assert.equal(data.employee.role, 'manager');
  assert.equal(data.mustChangePassword, true);
});

test('Org Admin can create an Employee', async () => {
  const { response, data } = await api('/api/employees', {
    method: 'POST',
    token: adminToken,
    body: {
      email: `created.employee.${stamp}@test.test`,
      password: temporaryPassword,
      employeeCode: 'EMP002',
      fullName: 'Created Employee',
      jobTitle: 'Software Developer',
    },
  });

  assert.equal(response.status, 201);
  assert.equal(data.employee.role, 'employee');
  assert.equal(data.mustChangePassword, true);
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
  const { response, data } = await api(`/api/employees/${workerB.id}`, { token: hrAdminToken });

  assert.equal(response.status, 404);
  assert.equal(data.message, 'Employee not found');
});

test('HR Admin employee list contains only their own organization', async () => {
  const { response, data } = await api('/api/employees', {
    token: hrAdminToken,
  });

  assert.equal(response.status, 200);

  const employeeIds = data.employees.map((employee) => employee.id);

  assert.ok(employeeIds.includes(workerA.id));
  assert.ok(!employeeIds.includes(workerB.id));

  const { response: responseB, data: dataB } = await api('/api/employees', {
    token: hrAdminBToken,
  });

  assert.equal(responseB.status, 200);

  const employeeIdsB = dataB.employees.map((employee) => employee.id);

  assert.ok(employeeIdsB.includes(workerB.id));
  assert.ok(!employeeIdsB.includes(workerA.id));
});

test('HR Admin can update an employee in their organization', async () => {
  const { response, data } = await api(`/api/employees/${workerA.id}`, {
    method: 'PATCH',
    token: hrAdminToken,
    body: {
      department: 'Quality Assurance',
      jobTitle: 'QA Engineer',
    },
  });

  assert.equal(response.status, 200);
  assert.equal(data.employee.department, 'Quality Assurance');
  assert.equal(data.employee.jobTitle, 'QA Engineer');
});

test('HR Admin can deactivate and reactivate an employee account', async () => {
  // 1. Confirm the employee can log in while active.
  const beforeDeactivation = await api('/api/auth/login', {
    method: 'POST',
    body: {
      email: workerB.email,
      password: permanentPassword,
    },
  });

  assert.equal(beforeDeactivation.response.status, 200);

  // 2. Deactivate the employee.
  const deactivated = await api(`/api/employees/${workerB.id}`, {
    method: 'DELETE',
    token: hrAdminBToken,
  });

  assert.equal(deactivated.response.status, 200);
  assert.equal(deactivated.data.employee.status, 'inactive');

  // 3. Confirm the employee record still exists.
  const employee = await api(`/api/employees/${workerB.id}`, {
    token: hrAdminBToken,
  });

  assert.equal(employee.response.status, 200);
  assert.equal(employee.data.employee.status, 'inactive');

  // 4. Confirm the inactive employee cannot log in.
  const blockedLogin = await api('/api/auth/login', {
    method: 'POST',
    body: {
      email: workerB.email,
      password: permanentPassword,
    },
  });

  assert.equal(blockedLogin.response.status, 403);
  assert.equal(blockedLogin.data.message, 'Your account is inactive');
  // 5. HR Admin reactivates the employee.
  const reactivated = await api(`/api/employees/${workerB.id}`, {
    method: 'PATCH',
    token: hrAdminBToken,
    body: {
      status: 'active',
    },
  });

  assert.equal(reactivated.response.status, 200);
  assert.equal(reactivated.data.employee.status, 'active');

  // 6. Confirm the employee can log in again.
  const afterReactivation = await api('/api/auth/login', {
    method: 'POST',
    body: {
      email: workerB.email,
      password: permanentPassword,
    },
  });

  assert.equal(afterReactivation.response.status, 200);
});

test('HR Admin cannot update unsupported employee fields', async () => {
  const { response, data } = await api(`/api/employees/${workerA.id}`, {
    method: 'PATCH',
    token: hrAdminToken,
    body: {
      roleName: 'manager',
    },
  });

  assert.equal(response.status, 400);
  assert.match(data.message, /Unsupported fields/);
});

test('Employee API rejects an invalid employee ID', async () => {
  const { response } = await api('/api/employees/invalid-id', {
    token: hrAdminToken,
  });

  assert.equal(response.status, 400);
});

test('Employee API rejects an empty update body', async () => {
  const { response, data } = await api(`/api/employees/${workerA.id}`, {
    method: 'PATCH',
    token: hrAdminToken,
    body: {},
  });

  assert.equal(response.status, 400);
  assert.ok(data.message);
});

test('HR Admin cannot update an employee with an invalid status', async () => {
  const { response, data } = await api(`/api/employees/${workerA.id}`, {
    method: 'PATCH',
    token: hrAdminToken,
    body: { status: 'terminated' },
  });

  assert.equal(response.status, 400);
  assert.ok(data.message);
});

test('HR Admin cannot update an employee with an empty full name', async () => {
  const { response, data } = await api(`/api/employees/${workerA.id}`, {
    method: 'PATCH',
    token: hrAdminToken,
    body: { fullName: '   ' },
  });

  assert.equal(response.status, 400);
  assert.ok(data.message);
});

test('HR Admin cannot update an employee with an invalid join date', async () => {
  const { response, data } = await api(`/api/employees/${workerA.id}`, {
    method: 'PATCH',
    token: hrAdminToken,
    body: { joinDate: '2026-02-30' },
  });

  assert.equal(response.status, 400);
  assert.ok(data.message);
});

test('HR Admin cannot update an employee with an invalid manager ID', async () => {
  const { response, data } = await api(`/api/employees/${workerA.id}`, {
    method: 'PATCH',
    token: hrAdminToken,
    body: { managerId: 0 },
  });

  assert.equal(response.status, 400);
  assert.ok(data.message);
});

test('HR Admin cannot update an employee with a non-string phone number', async () => {
  const { response, data } = await api(`/api/employees/${workerA.id}`, {
    method: 'PATCH',
    token: hrAdminToken,
    body: { phone: 9800000000 },
  });

  assert.equal(response.status, 400);
  assert.ok(data.message);
});

test('HR Admin cannot update an employee from another organization', async () => {
  // Get the employee's original details using their own organization's admin.
  const before = await api(`/api/employees/${workerB.id}`, {
    token: hrAdminBToken,
  });

  assert.equal(before.response.status, 200);

  // Try to update that employee using Organization A's HR Admin.
  const attemptedUpdate = await api(`/api/employees/${workerB.id}`, {
    method: 'PATCH',
    token: hrAdminToken,
    body: {
      department: 'Unauthorized Department',
      jobTitle: 'Unauthorized Job',
    },
  });

  assert.equal(attemptedUpdate.response.status, 404);
  assert.equal(attemptedUpdate.data.message, 'Employee not found');

  // Verify that the employee's details remain unchanged.
  const after = await api(`/api/employees/${workerB.id}`, {
    token: hrAdminBToken,
  });

  assert.equal(after.response.status, 200);
  assert.equal(after.data.employee.department, before.data.employee.department);
  assert.equal(after.data.employee.jobTitle, before.data.employee.jobTitle);
});

test('HR Admin cannot create an employee with invalid required fields', async () => {
  // Invalid email.
  const invalidEmail = await api('/api/employees', {
    method: 'POST',
    token: hrAdminToken,
    body: {
      email: 'not-an-email',
      password: temporaryPassword,
      employeeCode: 'INVALID01',
      fullName: 'Invalid Email Employee',
    },
  });

  assert.equal(invalidEmail.response.status, 400);
  assert.equal(invalidEmail.data.message, 'Invalid email address');

  // Password shorter than 8 characters.
  const shortPassword = await api('/api/employees', {
    method: 'POST',
    token: hrAdminToken,
    body: {
      email: `short.password.${stamp}@test.test`,
      password: 'short',
      employeeCode: 'INVALID02',
      fullName: 'Short Password Employee',
    },
  });

  assert.equal(shortPassword.response.status, 400);
  assert.match(shortPassword.data.message, /at least 8 characters/);

  // Missing required full name.
  const missingName = await api('/api/employees', {
    method: 'POST',
    token: hrAdminToken,
    body: {
      email: `missing.name.${stamp}@test.test`,
      password: temporaryPassword,
      employeeCode: 'INVALID03',
    },
  });

  assert.equal(missingName.response.status, 400);
  assert.ok(missingName.data.message);
});

test('HR Admin can filter and paginate employee lists', async () => {
  // Set predictable values for this test.
  const update = await api(`/api/employees/${workerA.id}`, {
    method: 'PATCH',
    token: hrAdminToken,
    body: {
      department: 'Quality Assurance',
      status: 'on_leave',
    },
  });

  assert.equal(update.response.status, 200);

  // Filter by department.
  const departmentFilter = await api('/api/employees?department=Quality%20Assurance', {
    token: hrAdminToken,
  });

  assert.equal(departmentFilter.response.status, 200);
  assert.ok(departmentFilter.data.employees.some((employee) => employee.id === workerA.id));
  assert.ok(
    departmentFilter.data.employees.every((employee) => employee.department === 'Quality Assurance')
  );

  // Filter by status.
  const statusFilter = await api('/api/employees?status=on_leave', {
    token: hrAdminToken,
  });

  assert.equal(statusFilter.response.status, 200);
  assert.ok(statusFilter.data.employees.some((employee) => employee.id === workerA.id));
  assert.ok(statusFilter.data.employees.every((employee) => employee.status === 'on_leave'));

  // Search by employee name.
  const nameSearch = await api('/api/employees?search=API%20Worker%20A', {
    token: hrAdminToken,
  });

  assert.equal(nameSearch.response.status, 200);
  assert.ok(nameSearch.data.employees.some((employee) => employee.id === workerA.id));

  // Search by employee code.
  const codeSearch = await api('/api/employees?search=EMP001', {
    token: hrAdminToken,
  });

  assert.equal(codeSearch.response.status, 200);
  assert.ok(codeSearch.data.employees.some((employee) => employee.id === workerA.id));

  // Pagination: fetch two consecutive pages.
  const firstPage = await api('/api/employees?limit=1&offset=0', {
    token: hrAdminToken,
  });

  const secondPage = await api('/api/employees?limit=1&offset=1', {
    token: hrAdminToken,
  });

  assert.equal(firstPage.response.status, 200);
  assert.equal(secondPage.response.status, 200);
  assert.equal(firstPage.data.employees.length, 1);
  assert.equal(secondPage.data.employees.length, 1);
  assert.notEqual(firstPage.data.employees[0].id, secondPage.data.employees[0].id);
});

test('Employee list rejects invalid pagination values', async () => {
  for (const query of ['limit=0', 'limit=201', 'offset=-1', 'limit=abc', 'offset=abc']) {
    const { response, data } = await api(`/api/employees?${query}`, {
      token: hrAdminToken,
    });

    assert.equal(response.status, 400, `Expected 400 for ${query}`);
    assert.equal(data.message, 'Invalid pagination values');
  }
});

test('Employee list rejects invalid filters', async () => {
  const invalidQueries = [
    'status=terminated',
    'status=',
    'department=',
    'search=',
    'status=ACTIVE',
  ];

  for (const query of invalidQueries) {
    const { response } = await api(`/api/employees?${query}`, {
      token: hrAdminToken,
    });

    assert.equal(response.status, 400, `Expected 400 for ${query}`);
  }
});

test('Manager cannot reset an employee password', async () => {
  const { response } = await api(`/api/employees/${workerA.id}/reset-password`, {
    method: 'POST',
    token: managerToken,
  });

  assert.equal(response.status, 403);
});

test('HR Admin cannot reset an employee from another organization', async () => {
  const { response, data } = await api(`/api/employees/${workerA.id}/reset-password`, {
    method: 'POST',
    token: adminBToken,
  });

  assert.equal(response.status, 404);
  assert.equal(data.message, 'Employee account not found');
});

test('HR Admin can reset an employee password and force a password change', async () => {
  const reset = await api(`/api/employees/${workerA.id}/reset-password`, {
    method: 'POST',
    token: adminToken,
  });

  assert.equal(reset.response.status, 200);
  assert.equal(reset.data.mustChangePassword, true);
  assert.equal(typeof reset.data.temporaryPassword, 'string');
  assert.ok(reset.data.temporaryPassword.length >= 8);

  // Employee can log in with the generated temporary password.
  const loginResult = await api('/api/auth/login', {
    method: 'POST',
    body: {
      email: `worker.a.${stamp}@test.test`,
      password: reset.data.temporaryPassword,
    },
  });

  assert.equal(loginResult.response.status, 200);
  assert.equal(loginResult.data.user.mustChangePassword, true);

  // Employee cannot access protected employee routes yet.
  const blocked = await api('/api/employees/me', {
    token: loginResult.data.token,
  });

  assert.equal(blocked.response.status, 403);

  // Employee changes the temporary password.
  const passwordChange = await api('/api/auth/change-password', {
    method: 'POST',
    token: loginResult.data.token,
    body: {
      currentPassword: reset.data.temporaryPassword,
      newPassword: 'Reset@789',
    },
  });

  assert.equal(passwordChange.response.status, 200);

  // Employee can now log in with the new permanent password.
  const newLogin = await api('/api/auth/login', {
    method: 'POST',
    body: {
      email: `worker.a.${stamp}@test.test`,
      password: 'Reset@789',
    },
  });

  assert.equal(newLogin.response.status, 200);
  assert.equal(newLogin.data.user.mustChangePassword, false);
});

test('HR Admin cannot reset a manager account', async () => {
  const { response, data } = await api(`/api/employees/${managerA.id}/reset-password`, {
    method: 'POST',
    token: adminToken,
  });

  assert.equal(response.status, 404);
  assert.equal(data.message, 'Employee account not found');
});
