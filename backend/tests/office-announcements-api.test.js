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
  'Office Announcements API tests must use the isolated test database'
);

const stamp = Date.now();
const temporaryPassword = 'Temporary@123';
const permanentPassword = 'Permanent@456';

let server;
let baseUrl;

let organizationId;
let secondOrganizationId;

let admin;
let manager;
let hrAdmin;
let employee;
let secondOrganizationAdmin;

let adminToken;
let managerToken;
let hrAdminToken;
let employeeToken;
let secondOrganizationAdminToken;

let announcementId;

const announcementInput = {
  title: 'Company New Year Holiday',
  description: 'Office will remain closed for the New Year.',
  announcementType: 'holiday',
  startDate: '2027-01-01',
  endDate: '2027-01-01',
};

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

async function createTestOrganization(prefix) {
  const result = await registerOrganization({
    name: `${prefix} Organization ${stamp}`,
    email: `${prefix}.org.${stamp}@test.test`,
    adminEmail: `${prefix}.admin.${stamp}@test.test`,
    adminPassword: temporaryPassword,
    adminFullName: `${prefix} Test Admin`,
  });

  return result;
}

async function countAnnouncementNotifications() {
  const result = await pool.query(
    `SELECT COUNT(*)::INTEGER AS count
       FROM notifications
       WHERE organization_id = $1
         AND related_type = 'office_announcement'
         AND related_id = $2`,
    [organizationId, announcementId]
  );

  return result.rows[0].count;
}

async function countNotificationsForAction(title) {
  const result = await pool.query(
    `SELECT COUNT(*)::INTEGER AS count
     FROM notifications
     WHERE organization_id = $1
       AND related_type = 'office_announcement'
       AND title = $2`,
    [organizationId, title]
  );

  return result.rows[0].count;
}

async function getLeaveDataSnapshot() {
  const requests = await pool.query(
    `SELECT COUNT(*)::INTEGER AS count
     FROM leave_requests
     WHERE organization_id = $1`,
    [organizationId]
  );

  const balances = await pool.query(
    `SELECT COALESCE(SUM(used_days), 0)::NUMERIC AS used_days
     FROM leave_balances
     WHERE organization_id = $1`,
    [organizationId]
  );

  return {
    leaveRequestCount: requests.rows[0].count,
    usedDays: Number(balances.rows[0].used_days),
  };
}

before(async () => {
  const result = await createTestOrganization('announcements');

  organizationId = result.organization.id;
  admin = result.admin;

  manager = await createEmployeeWithUser(organizationId, {
    email: `announcements.manager.${stamp}@test.test`,
    password: temporaryPassword,
    employeeCode: 'ANN-MGR',
    fullName: 'Announcements Test Manager',
    managerId: admin.id,
    roleName: 'manager',
  });

  hrAdmin = await createEmployeeWithUser(organizationId, {
    email: `announcements.hr.${stamp}@test.test`,
    password: temporaryPassword,
    employeeCode: 'ANN-HR',
    fullName: 'Announcements Test HR Admin',
    managerId: admin.id,
    roleName: 'hr_admin',
  });

  employee = await createEmployeeWithUser(organizationId, {
    email: `announcements.employee.${stamp}@test.test`,
    password: temporaryPassword,
    employeeCode: 'ANN-EMP',
    fullName: 'Announcements Test Employee',
    managerId: manager.id,
  });

  const secondOrganization = await createTestOrganization('announcements.other');

  secondOrganizationId = secondOrganization.organization.id;
  secondOrganizationAdmin = secondOrganization.admin;

  const users = [admin, manager, hrAdmin, employee, secondOrganizationAdmin];

  for (const user of users) {
    await changePassword(
      user.userId,
      user.organizationId ??
        (user === secondOrganizationAdmin ? secondOrganizationId : organizationId),
      temporaryPassword,
      permanentPassword
    );
  }

  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');

  baseUrl = `http://127.0.0.1:${server.address().port}`;

  adminToken = await login(`announcements.admin.${stamp}@test.test`);
  managerToken = await login(`announcements.manager.${stamp}@test.test`);
  hrAdminToken = await login(`announcements.hr.${stamp}@test.test`);
  employeeToken = await login(`announcements.employee.${stamp}@test.test`);

  secondOrganizationAdminToken = await login(`announcements.other.admin.${stamp}@test.test`);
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

  for (const id of [organizationId, secondOrganizationId]) {
    if (!id) continue;

    await pool.query('DELETE FROM notifications WHERE organization_id = $1', [id]);

    await pool.query('DELETE FROM office_announcements WHERE organization_id = $1', [id]);

    await pool.query('DELETE FROM leave_balances WHERE organization_id = $1', [id]);

    await pool.query('UPDATE employees SET manager_id = NULL WHERE organization_id = $1', [id]);

    await pool.query('DELETE FROM employees WHERE organization_id = $1', [id]);

    await pool.query('DELETE FROM users WHERE organization_id = $1', [id]);

    await pool.query('DELETE FROM leave_types WHERE organization_id = $1', [id]);

    await pool.query('DELETE FROM organizations WHERE id = $1', [id]);
  }

  await pool.end();
});

test('Office announcement routes reject unauthenticated requests', async () => {
  const { response, data } = await api('/api/leave/announcements');

  assert.equal(response.status, 401);
  assert.ok(data.message);
});

test('All four organization roles can view announcements', async () => {
  for (const token of [adminToken, hrAdminToken, managerToken, employeeToken]) {
    const { response, data } = await api('/api/leave/announcements', {
      token,
    });

    assert.equal(response.status, 200);
    assert.ok(Array.isArray(data.announcements));
  }
});

test('Manager and Employee cannot create office announcements', async () => {
  for (const token of [managerToken, employeeToken]) {
    const { response } = await api('/api/leave/announcements', {
      method: 'POST',
      token,
      body: announcementInput,
    });

    assert.equal(response.status, 403);
  }
});

test('HR Admin can create an office announcement', async () => {
  const { response, data } = await api('/api/leave/announcements', {
    method: 'POST',
    token: hrAdminToken,
    body: announcementInput,
  });

  assert.equal(response.status, 201);
  assert.equal(data.announcement.title, announcementInput.title);
  assert.equal(data.announcement.announcementType, 'holiday');
  assert.equal(data.announcement.status, 'active');
  assert.equal(data.announcement.createdBy, hrAdmin.userId);

  announcementId = data.announcement.id;
});

test('Creating an announcement notifies every active organization user', async () => {
  assert.equal(await countAnnouncementNotifications(), 4);

  assert.equal(await countNotificationsForAction('New office announcement'), 4);

  const recipients = await pool.query(
    `SELECT DISTINCT user_id
     FROM notifications
     WHERE organization_id = $1
       AND related_type = 'office_announcement'
       AND related_id = $2`,
    [organizationId, announcementId]
  );

  const recipientIds = recipients.rows.map((row) => row.user_id);

  for (const user of [admin, manager, hrAdmin, employee]) {
    assert.ok(
      recipientIds.includes(user.userId),
      `User ${user.userId} should receive the announcement notification`
    );
  }
});

test('Org Admin can create another announcement', async () => {
  const { response, data } = await api('/api/leave/announcements', {
    method: 'POST',
    token: adminToken,
    body: {
      ...announcementInput,
      title: 'Office Closure Notice',
      announcementType: 'office_closure',
    },
  });

  assert.equal(response.status, 201);
  assert.equal(data.announcement.createdBy, admin.userId);
  assert.equal(data.announcement.announcementType, 'office_closure');
});

test('All four organization roles can view one announcement', async () => {
  for (const token of [adminToken, hrAdminToken, managerToken, employeeToken]) {
    const { response, data } = await api(`/api/leave/announcements/${announcementId}`, { token });

    assert.equal(response.status, 200);
    assert.equal(data.announcement.id, announcementId);
  }
});

test('Another organization cannot view this announcement', async () => {
  const { response, data } = await api(`/api/leave/announcements/${announcementId}`, {
    token: secondOrganizationAdminToken,
  });

  assert.equal(response.status, 404);
  assert.equal(data.message, 'Office announcement not found');
});

test('Another organization cannot see this organization announcements', async () => {
  const { response, data } = await api('/api/leave/announcements', {
    token: secondOrganizationAdminToken,
  });

  assert.equal(response.status, 200);

  assert.equal(
    data.announcements.some((announcement) => announcement.id === announcementId),
    false
  );
});

test('Manager and Employee cannot update announcements', async () => {
  for (const token of [managerToken, employeeToken]) {
    const { response } = await api(`/api/leave/announcements/${announcementId}`, {
      method: 'PATCH',
      token,
      body: {
        ...announcementInput,
        title: 'Unauthorized Update',
      },
    });

    assert.equal(response.status, 403);
  }
});

test('HR Admin can update an active announcement', async () => {
  const updatedInput = {
    ...announcementInput,
    title: 'Updated Company Holiday',
    description: 'Updated holiday announcement.',
    endDate: '2027-01-02',
  };

  const { response, data } = await api(`/api/leave/announcements/${announcementId}`, {
    method: 'PATCH',
    token: hrAdminToken,
    body: updatedInput,
  });

  assert.equal(response.status, 200);
  assert.equal(data.announcement.title, updatedInput.title);
  assert.equal(data.announcement.description, updatedInput.description);
  assert.equal(data.announcement.updatedBy, hrAdmin.userId);
});

test('Updating an announcement sends fresh notifications to all users', async () => {
  assert.equal(await countAnnouncementNotifications(), 8);

  assert.equal(await countNotificationsForAction('Office announcement updated'), 4);
});

test('Another organization cannot update this announcement', async () => {
  const { response } = await api(`/api/leave/announcements/${announcementId}`, {
    method: 'PATCH',
    token: secondOrganizationAdminToken,
    body: {
      ...announcementInput,
      title: 'Cross Organization Update',
    },
  });

  assert.equal(response.status, 404);
});

test('Employee and Manager cannot cancel announcements', async () => {
  for (const token of [managerToken, employeeToken]) {
    const { response } = await api(`/api/leave/announcements/${announcementId}/cancel`, {
      method: 'PATCH',
      token,
    });

    assert.equal(response.status, 403);
  }
});

test('Org Admin can cancel an announcement', async () => {
  const { response, data } = await api(`/api/leave/announcements/${announcementId}/cancel`, {
    method: 'PATCH',
    token: adminToken,
  });

  assert.equal(response.status, 200);
  assert.equal(data.announcement.status, 'cancelled');
  assert.equal(data.announcement.cancelledBy, admin.userId);
  assert.ok(data.announcement.cancelledAt);
});

test('Cancelling an announcement sends fresh notifications to all users', async () => {
  assert.equal(await countAnnouncementNotifications(), 12);

  assert.equal(await countNotificationsForAction('Office announcement cancelled'), 4);
});

test('Cancelled announcements cannot be updated', async () => {
  const { response } = await api(`/api/leave/announcements/${announcementId}`, {
    method: 'PATCH',
    token: adminToken,
    body: {
      ...announcementInput,
      title: 'Attempted Cancelled Update',
    },
  });

  assert.equal(response.status, 400);
});

test('Cancelled announcements cannot be cancelled again', async () => {
  const { response } = await api(`/api/leave/announcements/${announcementId}/cancel`, {
    method: 'PATCH',
    token: adminToken,
  });

  assert.equal(response.status, 400);
});

test('Cancelled announcements remain visible in the announcement history', async () => {
  const { response, data } = await api('/api/leave/announcements', {
    token: employeeToken,
  });

  assert.equal(response.status, 200);

  const cancelled = data.announcements.find((announcement) => announcement.id === announcementId);

  assert.ok(cancelled);
  assert.equal(cancelled.status, 'cancelled');
});

test('Invalid announcement IDs are rejected', async () => {
  const { response } = await api('/api/leave/announcements/abc', {
    token: adminToken,
  });

  assert.equal(response.status, 400);
});

test('Invalid announcement types are rejected', async () => {
  const { response } = await api('/api/leave/announcements', {
    method: 'POST',
    token: adminToken,
    body: {
      ...announcementInput,
      announcementType: 'personal_leave',
    },
  });

  assert.equal(response.status, 400);
});

test('Invalid announcement dates are rejected', async () => {
  const { response } = await api('/api/leave/announcements', {
    method: 'POST',
    token: adminToken,
    body: {
      ...announcementInput,
      startDate: '2027-02-30',
    },
  });

  assert.equal(response.status, 400);
});

test('End date earlier than start date is rejected', async () => {
  const { response } = await api('/api/leave/announcements', {
    method: 'POST',
    token: adminToken,
    body: {
      ...announcementInput,
      startDate: '2027-01-05',
      endDate: '2027-01-01',
    },
  });

  assert.equal(response.status, 400);
});

test('Invalid announcement status filters are rejected', async () => {
  const { response } = await api('/api/leave/announcements?status=pending', { token: adminToken });

  assert.equal(response.status, 400);
});

test('Office announcements never create personal leave requests or consume leave balances', async () => {
  const beforeSnapshot = await getLeaveDataSnapshot();

  const { response } = await api('/api/leave/announcements', {
    method: 'POST',
    token: adminToken,
    body: {
      ...announcementInput,
      title: 'No Balance Deduction Test',
      announcementType: 'company_leave',
    },
  });

  assert.equal(response.status, 201);

  const afterSnapshot = await getLeaveDataSnapshot();

  assert.deepEqual(afterSnapshot, beforeSnapshot);
});
