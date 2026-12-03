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
let manager;
let adminToken;
let managerToken;
let employeeToken;
let leaveTypeId;
let leaveRequestId;
let rejectedLeaveRequestId;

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
    name: `Leave API Test ${stamp}`,
    email: `leave.org.${stamp}@test.test`,
    adminEmail: `leave.admin.${stamp}@test.test`,
    adminPassword: temporaryPassword,
    adminFullName: 'Leave Test Admin',
  });

  organizationId = result.organization.id;
  admin = result.admin;

  manager = await createEmployeeWithUser(organizationId, {
    email: `leave.manager.${stamp}@test.test`,
    password: temporaryPassword,
    roleName: 'manager',
    employeeCode: 'LEV002',
    fullName: 'Leave Test Manager',
    managerId: admin.id,
  });

  employee = await createEmployeeWithUser(organizationId, {
    email: `leave.employee.${stamp}@test.test`,
    password: temporaryPassword,
    employeeCode: 'LEV001',
    fullName: 'Leave Test Employee',
    managerId: manager.id,
  });

  await changePassword(admin.userId, organizationId, temporaryPassword, permanentPassword);
  await changePassword(employee.userId, organizationId, temporaryPassword, permanentPassword);
  await changePassword(manager.userId, organizationId, temporaryPassword, permanentPassword);

  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');

  baseUrl = `http://127.0.0.1:${server.address().port}`;

  adminToken = await login(`leave.admin.${stamp}@test.test`);
  employeeToken = await login(`leave.employee.${stamp}@test.test`);
  managerToken = await login(`leave.manager.${stamp}@test.test`);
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
    // Temporarily disable user-defined triggers for isolated test cleanup.
    await pool.query('ALTER TABLE leave_requests DISABLE TRIGGER USER');

    try {
      await pool.query('DELETE FROM leave_requests WHERE organization_id = $1', [organizationId]);
    } finally {
      await pool.query('ALTER TABLE leave_requests ENABLE TRIGGER USER');
    }

    await pool.query('DELETE FROM notifications WHERE organization_id = $1', [organizationId]);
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

test('Leave routes reject requests without authentication', async () => {
  const { response, data } = await api('/api/leave/types');

  assert.equal(response.status, 401);
  assert.equal(data.message, 'Access denied. No token provided.');
});

test('HR Admin can create a leave type', async () => {
  const { response, data } = await api('/api/leave/types', {
    method: 'POST',
    token: adminToken,
    body: {
      name: 'Annual Leave',
      daysPerYear: 10,
      isPaid: true,
    },
  });

  assert.equal(response.status, 201);
  assert.equal(data.type.name, 'Annual Leave');
  assert.equal(Number(data.type.daysPerYear), 10);

  leaveTypeId = data.type.id;
});

test('Employee can view leave types and their leave balance', async () => {
  const types = await api('/api/leave/types', {
    token: employeeToken,
  });

  assert.equal(types.response.status, 200);
  assert.ok(types.data.types.some((type) => type.id === leaveTypeId));

  const balance = await api('/api/leave/balance/me', {
    token: employeeToken,
  });

  assert.equal(balance.response.status, 200);
  assert.equal(balance.data.count, 1);
  assert.equal(Number(balance.data.balances[0].allocatedDays), 10);
  assert.equal(Number(balance.data.balances[0].usedDays), 0);
  assert.equal(Number(balance.data.balances[0].remainingDays), 10);
});

test('Employee can submit a leave request', async () => {
  const year = new Date().getFullYear();

  const { response, data } = await api('/api/leave/requests', {
    method: 'POST',
    token: employeeToken,
    body: {
      leaveTypeId,
      startDate: `${year}-12-01`,
      endDate: `${year}-12-02`,
      days: 2,
      reason: 'Personal work',
    },
  });

  assert.equal(response.status, 201);
  assert.equal(data.request.status, 'pending');
  assert.equal(data.request.employeeId, employee.id);
  assert.equal(Number(data.request.days), 2);

  leaveRequestId = data.request.id;
});

test('Manager can submit, view, and cancel their own leave request', async () => {
  const year = new Date().getFullYear();

  const submitted = await api('/api/leave/requests', {
    method: 'POST',
    token: managerToken,
    body: {
      leaveTypeId,
      startDate: `${year}-12-20`,
      endDate: `${year}-12-20`,
      days: 1,
      reason: 'Manager personal leave',
    },
  });

  assert.equal(submitted.response.status, 201);
  assert.equal(submitted.data.request.employeeId, manager.id);

  const history = await api('/api/leave/requests/me', {
    token: managerToken,
  });

  assert.equal(history.response.status, 200);
  assert.ok(history.data.requests.some((request) => request.id === submitted.data.request.id));

  const cancelled = await api(`/api/leave/requests/${submitted.data.request.id}/cancel`, {
    method: 'PATCH',
    token: managerToken,
  });

  assert.equal(cancelled.response.status, 200);
  assert.equal(cancelled.data.request.status, 'cancelled');
});

test('HR Admin can submit, view, and cancel their own leave request', async () => {
  const year = new Date().getFullYear();

  const submitted = await api('/api/leave/requests', {
    method: 'POST',
    token: adminToken,
    body: {
      leaveTypeId,
      startDate: `${year}-12-21`,
      endDate: `${year}-12-21`,
      days: 1,
      reason: 'HR Admin personal leave',
    },
  });

  assert.equal(submitted.response.status, 201);
  assert.equal(submitted.data.request.employeeId, admin.id);

  const history = await api('/api/leave/requests/me', {
    token: adminToken,
  });

  assert.equal(history.response.status, 200);
  assert.ok(history.data.requests.some((request) => request.id === submitted.data.request.id));

  const selfReview = await api(`/api/leave/requests/${submitted.data.request.id}/review`, {
    method: 'PATCH',
    token: adminToken,
    body: {
      decision: 'approved',
      note: 'Attempted self-review',
    },
  });

  assert.equal(selfReview.response.status, 403);
  assert.match(selfReview.data.message, /cannot review your own leave request/i);

  const cancelled = await api(`/api/leave/requests/${submitted.data.request.id}/cancel`, {
    method: 'PATCH',
    token: adminToken,
  });

  assert.equal(cancelled.response.status, 200);
  assert.equal(cancelled.data.request.status, 'cancelled');
});

test('HR Admin can review and approve a pending leave request', async () => {
  const pending = await api('/api/leave/requests/pending', {
    token: adminToken,
  });

  assert.equal(pending.response.status, 200);
  assert.ok(pending.data.requests.some((request) => request.id === leaveRequestId));

  const { response, data } = await api(`/api/leave/requests/${leaveRequestId}/review`, {
    method: 'PATCH',
    token: adminToken,
    body: {
      decision: 'approved',
      note: 'Approved by HR',
    },
  });

  assert.equal(response.status, 200);
  assert.equal(data.request.status, 'approved');

  const notifications = await api('/api/notifications', {
    token: employeeToken,
  });

  assert.equal(notifications.response.status, 200);

  const approvalNotification = notifications.data.notifications.find(
    (notification) =>
      notification.type === 'leave_approved' && notification.relatedId === leaveRequestId
  );

  assert.ok(approvalNotification);
  assert.equal(approvalNotification.title, 'Leave request approved');
});

test('Approval deducts leave balance and employee can cancel approved leave', async () => {
  const afterApproval = await api('/api/leave/balance/me', {
    token: employeeToken,
  });

  assert.equal(afterApproval.response.status, 200);
  assert.equal(Number(afterApproval.data.balances[0].usedDays), 2);
  assert.equal(Number(afterApproval.data.balances[0].remainingDays), 8);

  const cancelled = await api(`/api/leave/requests/${leaveRequestId}/cancel`, {
    method: 'PATCH',
    token: employeeToken,
  });

  assert.equal(cancelled.response.status, 200);
  assert.equal(cancelled.data.request.status, 'cancelled');

  const afterCancellation = await api('/api/leave/balance/me', {
    token: employeeToken,
  });

  assert.equal(afterCancellation.response.status, 200);
  assert.equal(Number(afterCancellation.data.balances[0].usedDays), 0);
  assert.equal(Number(afterCancellation.data.balances[0].remainingDays), 10);
});

test('HR Admin can reject a leave request and employee receives notification', async () => {
  const year = new Date().getFullYear();

  const submitted = await api('/api/leave/requests', {
    method: 'POST',
    token: employeeToken,
    body: {
      leaveTypeId,
      startDate: `${year}-12-10`,
      endDate: `${year}-12-11`,
      days: 2,
      reason: 'Personal work',
    },
  });

  assert.equal(submitted.response.status, 201);
  rejectedLeaveRequestId = submitted.data.request.id;

  const reviewed = await api(`/api/leave/requests/${rejectedLeaveRequestId}/review`, {
    method: 'PATCH',
    token: adminToken,
    body: {
      decision: 'rejected',
      note: 'Insufficient staffing',
    },
  });

  assert.equal(reviewed.response.status, 200);
  assert.equal(reviewed.data.request.status, 'rejected');

  const notifications = await api('/api/notifications', {
    token: employeeToken,
  });

  assert.equal(notifications.response.status, 200);

  const rejectionNotification = notifications.data.notifications.find(
    (notification) =>
      notification.type === 'leave_rejected' && notification.relatedId === rejectedLeaveRequestId
  );

  assert.ok(rejectionNotification);
  assert.equal(rejectionNotification.title, 'Leave request rejected');
});

test('Leave API rejects cross-year leave requests', async () => {
  const year = new Date().getFullYear();

  const { response, data } = await api('/api/leave/requests', {
    method: 'POST',
    token: employeeToken,
    body: {
      leaveTypeId,
      startDate: `${year}-12-31`,
      endDate: `${year + 1}-01-01`,
      days: 2,
      reason: 'Cross-year test',
    },
  });

  assert.equal(response.status, 400);
  assert.match(data.message, /cross into another year/i);
});

test('HR Admin can view and filter organization-wide leave requests', async () => {
  const year = new Date().getFullYear();

  const submitted = await api('/api/leave/requests', {
    method: 'POST',
    token: employeeToken,
    body: {
      leaveTypeId,
      startDate: `${year}-12-15`,
      endDate: `${year}-12-15`,
      days: 1,
      reason: 'Organization history test',
    },
  });

  assert.equal(submitted.response.status, 201);

  const allRequests = await api('/api/leave/requests', {
    token: adminToken,
  });

  assert.equal(allRequests.response.status, 200);
  assert.ok(allRequests.data.requests.some((request) => request.id === submitted.data.request.id));

  const filtered = await api('/api/leave/requests?status=pending', {
    token: adminToken,
  });

  assert.equal(filtered.response.status, 200);
  assert.ok(filtered.data.requests.every((request) => request.status === 'pending'));

  const employeeFiltered = await api(`/api/leave/requests?employeeId=${employee.id}`, {
    token: adminToken,
  });

  assert.equal(employeeFiltered.response.status, 200);
  assert.ok(employeeFiltered.data.requests.every((request) => request.employeeId === employee.id));
});

test('Only HR Admin can view organization-wide leave requests', async () => {
  for (const token of [employeeToken, managerToken]) {
    const { response } = await api('/api/leave/requests', { token });
    assert.equal(response.status, 403);
  }
});

test('HR Admin can view organization-wide leave balances', async () => {
  const year = new Date().getFullYear();

  const { response, data } = await api(`/api/leave/balances?year=${year}`, { token: adminToken });

  assert.equal(response.status, 200);
  assert.ok(data.balances.length > 0);

  const employeeBalance = data.balances.find((balance) => balance.employeeId === employee.id);

  assert.ok(employeeBalance);
  assert.equal(employeeBalance.leaveTypeId, leaveTypeId);
  assert.equal(employeeBalance.year, year);
});

test('Only HR Admin can view organization-wide leave balances', async () => {
  for (const token of [employeeToken, managerToken]) {
    const { response } = await api('/api/leave/balances', { token });
    assert.equal(response.status, 403);
  }
});

test('Organization-wide leave endpoints reject invalid filters', async () => {
  const invalidStatus = await api('/api/leave/requests?status=unknown', {
    token: adminToken,
  });

  assert.equal(invalidStatus.response.status, 400);

  const invalidEmployee = await api('/api/leave/requests?employeeId=abc', {
    token: adminToken,
  });

  assert.equal(invalidEmployee.response.status, 400);

  const invalidYear = await api('/api/leave/balances?year=2200', {
    token: adminToken,
  });

  assert.equal(invalidYear.response.status, 400);
});
