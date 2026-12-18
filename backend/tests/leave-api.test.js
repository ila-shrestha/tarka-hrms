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
let leaveTypeId;
let leaveRequestId;
let rejectedLeaveRequestId;

let admin;
let manager;
let hrAdmin;
let employee;

let adminToken;
let managerToken;
let hrAdminToken;
let employeeToken;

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
    employeeCode: 'LEV002',
    fullName: 'Leave Test Manager',
    managerId: admin.id,
    roleName: 'manager',
  });

  hrAdmin = await createEmployeeWithUser(organizationId, {
    email: `leave.hr.${stamp}@test.test`,
    password: temporaryPassword,
    employeeCode: 'LEV003',
    fullName: 'Leave Test HR Admin',
    managerId: admin.id,
    roleName: 'hr_admin',
  });

  employee = await createEmployeeWithUser(organizationId, {
    email: `leave.employee.${stamp}@test.test`,
    password: temporaryPassword,
    employeeCode: 'LEV001',
    fullName: 'Leave Test Employee',
    managerId: manager.id,
  });

  await changePassword(admin.userId, organizationId, temporaryPassword, permanentPassword);
  await changePassword(manager.userId, organizationId, temporaryPassword, permanentPassword);
  await changePassword(hrAdmin.userId, organizationId, temporaryPassword, permanentPassword);
  await changePassword(employee.userId, organizationId, temporaryPassword, permanentPassword);

  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');

  baseUrl = `http://127.0.0.1:${server.address().port}`;

  adminToken = await login(`leave.admin.${stamp}@test.test`);
  managerToken = await login(`leave.manager.${stamp}@test.test`);
  hrAdminToken = await login(`leave.hr.${stamp}@test.test`);
  employeeToken = await login(`leave.employee.${stamp}@test.test`);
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

test('Org Admin can create a leave type', async () => {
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

test('HR Admin can create a leave type', async () => {
  const { response, data } = await api('/api/leave/types', {
    method: 'POST',
    token: hrAdminToken,
    body: {
      name: 'Sick Leave',
      daysPerYear: 5,
      isPaid: true,
    },
  });

  assert.equal(response.status, 201);
  assert.equal(data.type.name, 'Sick Leave');
  assert.equal(Number(data.type.daysPerYear), 5);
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
  assert.equal(balance.data.count, 2);

  const annualBalance = balance.data.balances.find((item) => item.leaveTypeId === leaveTypeId);

  assert.ok(annualBalance, 'Annual Leave balance should exist');
  assert.equal(Number(annualBalance.allocatedDays), 10);
  assert.equal(Number(annualBalance.usedDays), 0);
  assert.equal(Number(annualBalance.remainingDays), 10);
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

test('CEO can review Manager and HR Admin leave requests only', async () => {
  const year = new Date().getFullYear();

  const managerSubmission = await api('/api/leave/requests', {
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

  assert.equal(managerSubmission.response.status, 201);
  const managerRequestId = managerSubmission.data.request.id;

  const hrSubmission = await api('/api/leave/requests', {
    method: 'POST',
    token: hrAdminToken,
    body: {
      leaveTypeId,
      startDate: `${year}-12-21`,
      endDate: `${year}-12-21`,
      days: 1,
      reason: 'HR personal leave',
    },
  });

  assert.equal(hrSubmission.response.status, 201);
  const hrRequestId = hrSubmission.data.request.id;

  const pending = await api('/api/leave/requests/pending', {
    token: adminToken,
  });

  assert.equal(pending.response.status, 200);
  assert.ok(pending.data.requests.some((request) => request.id === managerRequestId));
  assert.ok(pending.data.requests.some((request) => request.id === hrRequestId));
  assert.ok(!pending.data.requests.some((request) => request.id === leaveRequestId));

  const managerSelfReview = await api(`/api/leave/requests/${managerRequestId}/review`, {
    method: 'PATCH',
    token: managerToken,
    body: { decision: 'approved' },
  });

  assert.equal(managerSelfReview.response.status, 403);

  const managerHrReview = await api(`/api/leave/requests/${hrRequestId}/review`, {
    method: 'PATCH',
    token: managerToken,
    body: { decision: 'approved' },
  });

  assert.equal(managerHrReview.response.status, 403);

  const managerPending = await api('/api/leave/requests/pending', {
    token: managerToken,
  });

  assert.equal(managerPending.response.status, 200);
  assert.ok(!managerPending.data.requests.some((request) => request.id === managerRequestId));
  assert.ok(!managerPending.data.requests.some((request) => request.id === hrRequestId));
  assert.ok(managerPending.data.requests.some((request) => request.id === leaveRequestId));

  const managerReview = await api(`/api/leave/requests/${managerRequestId}/review`, {
    method: 'PATCH',
    token: adminToken,
    body: { decision: 'approved', note: 'Approved by CEO' },
  });

  assert.equal(managerReview.response.status, 200);
  assert.equal(managerReview.data.request.status, 'approved');

  const hrReview = await api(`/api/leave/requests/${hrRequestId}/review`, {
    method: 'PATCH',
    token: adminToken,
    body: { decision: 'approved', note: 'Approved by CEO' },
  });

  assert.equal(hrReview.response.status, 200);
  assert.equal(hrReview.data.request.status, 'approved');
});

test('HR Admin cannot view or review pending leave requests', async () => {
  const pending = await api('/api/leave/requests/pending', {
    token: hrAdminToken,
  });

  assert.equal(pending.response.status, 403);

  const reviewed = await api(`/api/leave/requests/${leaveRequestId}/review`, {
    method: 'PATCH',
    token: hrAdminToken,
    body: { decision: 'approved' },
  });

  assert.equal(reviewed.response.status, 403);
});

test('Manager can approve a leave request from their direct-report Employee', async () => {
  const ceoReview = await api(`/api/leave/requests/${leaveRequestId}/review`, {
    method: 'PATCH',
    token: adminToken,
    body: {
      decision: 'approved',
      note: 'This should not be allowed',
    },
  });

  assert.equal(ceoReview.response.status, 403);

  const pending = await api('/api/leave/requests/pending', {
    token: managerToken,
  });

  assert.equal(pending.response.status, 200);
  assert.ok(pending.data.requests.some((request) => request.id === leaveRequestId));

  const { response, data } = await api(`/api/leave/requests/${leaveRequestId}/review`, {
    method: 'PATCH',
    token: managerToken,
    body: {
      decision: 'approved',
      note: 'Approved by Manager',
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

test('Manager can reject a direct-report Employee leave request and employee receives notification', async () => {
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
    token: managerToken,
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

test('Manager can submit and view their own leave request', async () => {
  const year = new Date().getFullYear();

  const created = await api('/api/leave/requests', {
    method: 'POST',
    token: managerToken,
    body: {
      leaveTypeId,
      startDate: `${year}-12-15`,
      endDate: `${year}-12-15`,
      days: 1,
      reason: 'Manager personal leave',
    },
  });

  assert.equal(created.response.status, 201);
  assert.equal(created.data.request.status, 'pending');
  assert.equal(created.data.request.employeeId, manager.id);

  const requests = await api('/api/leave/requests/me', {
    token: managerToken,
  });

  assert.equal(requests.response.status, 200);
  assert.ok(requests.data.requests.some(
    (request) => request.id === created.data.request.id
  ));
});

test('Org Admin can submit personal leave but cannot use the normal approval workflow', async () => {
  const year = new Date().getFullYear();

  const { response, data } = await api('/api/leave/requests', {
    method: 'POST',
    token: adminToken,
    body: {
      leaveTypeId,
      startDate: `${year}-12-10`,
      endDate: `${year}-12-10`,
      days: 1,
      reason: 'Personal work',
    },
  });

  assert.equal(response.status, 201);
  assert.equal(data.request.status, 'pending');
  assert.equal(data.request.employeeId, admin.id);

  const pending = await api('/api/leave/requests/pending', {
    token: adminToken,
  });

  assert.equal(pending.response.status, 200);
  assert.ok(!pending.data.requests.some((request) => request.id === data.request.id));

  const selfReview = await api(`/api/leave/requests/${data.request.id}/review`, {
    method: 'PATCH',
    token: adminToken,
    body: { decision: 'approved' },
  });

  assert.equal(selfReview.response.status, 403);
});

test('Org Admin and HR Admin can view and filter organization-wide leave requests', async () => {
  const allRequests = await api('/api/leave/requests', {
    token: adminToken,
  });

  assert.equal(allRequests.response.status, 200);
  assert.ok(allRequests.data.requests.length >= 1);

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

  // HR Admin should have the same organization-wide read access.
  const hrRequests = await api('/api/leave/requests', {
    token: hrAdminToken,
  });

  assert.equal(hrRequests.response.status, 200);
});

test('Only Org Admin and HR Admin can view organization-wide leave requests', async () => {
  for (const token of [employeeToken, managerToken]) {
    const { response } = await api('/api/leave/requests', { token });
    assert.equal(response.status, 403);
  }
});

test('Org Admin and HR Admin can view organization-wide leave balances', async () => {
  const year = new Date().getFullYear();

  const { response, data } = await api(`/api/leave/balances?year=${year}`, {
    token: adminToken,
  });

  assert.equal(response.status, 200);
  assert.ok(Array.isArray(data.balances));
  assert.ok(data.balances.length >= 3);

  const hrBalances = await api(`/api/leave/balances?year=${year}`, {
    token: hrAdminToken,
  });

  assert.equal(hrBalances.response.status, 200);
  assert.ok(Array.isArray(hrBalances.data.balances));
});

test('Only Org Admin and HR Admin can view organization-wide leave balances', async () => {
  const year = new Date().getFullYear();

  for (const token of [employeeToken, managerToken]) {
    const { response } = await api(`/api/leave/balances?year=${year}`, { token });
    assert.equal(response.status, 403);
  }
});

test('Leave API rejects invalid organization-wide leave filters', async () => {
  const invalidStatus = await api('/api/leave/requests?status=unknown', {
    token: adminToken,
  });

  assert.equal(invalidStatus.response.status, 400);

  const invalidEmployee = await api('/api/leave/requests?employeeId=abc', {
    token: adminToken,
  });

  assert.equal(invalidEmployee.response.status, 400);
});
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

test('Org Admin can create a leave type', async () => {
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

test('HR Admin can create a leave type', async () => {
  const { response, data } = await api('/api/leave/types', {
    method: 'POST',
    token: hrAdminToken,
    body: {
      name: 'Sick Leave',
      daysPerYear: 5,
      isPaid: true,
    },
  });

  assert.equal(response.status, 201);
  assert.equal(data.type.name, 'Sick Leave');
  assert.equal(Number(data.type.daysPerYear), 5);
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
  assert.equal(balance.data.count, 2);

  const annualBalance = balance.data.balances.find((item) => item.leaveTypeId === leaveTypeId);

  assert.ok(annualBalance, 'Annual Leave balance should exist');
  assert.equal(Number(annualBalance.allocatedDays), 10);
  assert.equal(Number(annualBalance.usedDays), 0);
  assert.equal(Number(annualBalance.remainingDays), 10);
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

test('CEO can review Manager and HR Admin leave requests only', async () => {
  const year = new Date().getFullYear();

  // Manager submits a personal leave request.
  const managerSubmission = await api('/api/leave/requests', {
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

  assert.equal(managerSubmission.response.status, 201);
  const managerRequestId = managerSubmission.data.request.id;

  // HR Admin submits a personal leave request.
  const hrSubmission = await api('/api/leave/requests', {
    method: 'POST',
    token: hrAdminToken,
    body: {
      leaveTypeId,
      startDate: `${year}-12-21`,
      endDate: `${year}-12-21`,
      days: 1,
      reason: 'HR personal leave',
    },
  });

  assert.equal(hrSubmission.response.status, 201);
  const hrRequestId = hrSubmission.data.request.id;

  // CEO sees Manager and HR Admin requests, but not Employee requests.
  const pending = await api('/api/leave/requests/pending', {
    token: adminToken,
  });

  assert.equal(pending.response.status, 200);
  assert.ok(pending.data.requests.some((request) => request.id === managerRequestId));
  assert.ok(pending.data.requests.some((request) => request.id === hrRequestId));
  assert.ok(!pending.data.requests.some((request) => request.id === leaveRequestId));

  // Manager cannot review their own leave request.
  const managerSelfReview = await api(`/api/leave/requests/${managerRequestId}/review`, {
    method: 'PATCH',
    token: managerToken,
    body: { decision: 'approved' },
  });

  assert.equal(managerSelfReview.response.status, 403);

  // Manager cannot review an HR Admin's leave request.
  const managerHrReview = await api(`/api/leave/requests/${hrRequestId}/review`, {
    method: 'PATCH',
    token: managerToken,
    body: { decision: 'approved' },
  });

  assert.equal(managerHrReview.response.status, 403);

  // Manager's pending list must not include their own or HR Admin requests.
  const managerPending = await api('/api/leave/requests/pending', {
    token: managerToken,
  });

  assert.equal(managerPending.response.status, 200);
  assert.ok(!managerPending.data.requests.some((request) => request.id === managerRequestId));
  assert.ok(!managerPending.data.requests.some((request) => request.id === hrRequestId));
  assert.ok(managerPending.data.requests.some((request) => request.id === leaveRequestId));

  // CEO approves the Manager's request.
  const managerReview = await api(`/api/leave/requests/${managerRequestId}/review`, {
    method: 'PATCH',
    token: adminToken,
    body: { decision: 'approved', note: 'Approved by CEO' },
  });

  assert.equal(managerReview.response.status, 200);
  assert.equal(managerReview.data.request.status, 'approved');

  // CEO approves the HR Admin's request.
  const hrReview = await api(`/api/leave/requests/${hrRequestId}/review`, {
    method: 'PATCH',
    token: adminToken,
    body: { decision: 'approved', note: 'Approved by CEO' },
  });

  assert.equal(hrReview.response.status, 200);
  assert.equal(hrReview.data.request.status, 'approved');
});

test('HR Admin cannot view or review pending leave requests', async () => {
  const pending = await api('/api/leave/requests/pending', {
    token: hrAdminToken,
  });

  assert.equal(pending.response.status, 403);

  const reviewed = await api(`/api/leave/requests/${leaveRequestId}/review`, {
    method: 'PATCH',
    token: hrAdminToken,
    body: { decision: 'approved' },
  });

  assert.equal(reviewed.response.status, 403);
});

test('Manager can approve a leave request from their direct-report Employee', async () => {
  // CEO cannot approve an ordinary Employee's request.
  const ceoReview = await api(`/api/leave/requests/${leaveRequestId}/review`, {
    method: 'PATCH',
    token: adminToken,
    body: {
      decision: 'approved',
      note: 'This should not be allowed',
    },
  });

  assert.equal(ceoReview.response.status, 403);

  // Manager sees the Employee's request.
  const pending = await api('/api/leave/requests/pending', {
    token: managerToken,
  });

  assert.equal(pending.response.status, 200);
  assert.ok(pending.data.requests.some((request) => request.id === leaveRequestId));

  const { response, data } = await api(`/api/leave/requests/${leaveRequestId}/review`, {
    method: 'PATCH',
    token: managerToken,
    body: {
      decision: 'approved',
      note: 'Approved by Manager',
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

test('Manager can reject a direct-report Employee leave request and employee receives notification', async () => {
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
    token: managerToken,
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

test('Manager can submit and view their own leave request', async () => {
  const year = new Date().getFullYear();

  const created = await api('/api/leave/requests', {
    method: 'POST',
    token: managerToken,
    body: {
      leaveTypeId,
      startDate: `${year}-12-15`,
      endDate: `${year}-12-15`,
      days: 1,
      reason: 'Manager personal leave',
    },
  });

  assert.equal(created.response.status, 201);
  assert.equal(created.data.request.status, 'pending');
  assert.equal(created.data.request.employeeId, manager.id);

  const requests = await api('/api/leave/requests/me', {
    token: managerToken,
  });

  assert.equal(requests.response.status, 200);
  assert.ok(requests.data.requests.some(
    (request) => request.id === created.data.request.id
  ));
});

test('Org Admin can submit personal leave but cannot use the normal approval workflow', async () => {
test('HR Admin can submit their own leave request', async () => {
  const year = new Date().getFullYear();

  const { response, data } = await api('/api/leave/requests', {
    method: 'POST',
    token: adminToken,
    body: {
      leaveTypeId,
      startDate: `${year}-12-10`,
      endDate: `${year}-12-10`,
      days: 1,
      reason: 'Personal work',
    },
  });

  assert.equal(response.status, 201);
  assert.equal(data.request.status, 'pending');
  assert.equal(data.request.employeeId, admin.id);
});

test('Manager can submit and view their own leave request', async () => {
  const year = new Date().getFullYear();

  const created = await api('/api/leave/requests', {
    method: 'POST',
    token: managerToken,
    body: {
      leaveTypeId,
      startDate: `${year}-12-15`,
      endDate: `${year}-12-15`,
      days: 1,
      reason: 'Manager personal leave',
    },
  });

