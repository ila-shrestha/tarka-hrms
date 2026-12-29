import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';

import app from '../src/app.js';
import pool from '../src/config/db.js';
import { registerOrganization } from '../src/modules/organizations/organizations.queries.js';
import { changePassword } from '../src/modules/auth/auth.service.js';

assert.equal(
  process.env.DB_NAME,
  'tarka_hrms_schema_final_test',
  'API tests must use the isolated test database'
);

const stamp = Date.now();
const temporaryPassword = 'Temporary@123';
const permanentPassword = 'Permanent@456';
const year = new Date().getFullYear();

let server;
let baseUrl;
let organizationId;
let admin;

// Team A (manager) and Team B (otherManager) are in the same organization.
let manager;
let otherManager;
let alice; // reports to manager
let bob; // reports to manager
let carol; // reports to otherManager

let adminToken;
let managerToken;
let otherManagerToken;
let aliceToken;
let bobToken;
let carolToken;

let leaveTypeId;
let aliceTaskAssignmentId;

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

const email = (name) => `mgr.${name}.${stamp}@test.test`;

// HR Admin creates accounts through the real API, then each user sets a permanent password.
async function createAccount(path, name, code, managerId) {
  const { response, data } = await api(path, {
    method: 'POST',
    token: adminToken,
    body: {
      email: email(name),
      password: temporaryPassword,
      employeeCode: code,
      fullName: `Mgr Test ${name}`,
      ...(managerId ? { managerId } : {}),
    },
  });

  assert.equal(response.status, 201, `Create ${name} failed: ${JSON.stringify(data)}`);

  await changePassword(data.employee.userId, organizationId, temporaryPassword, permanentPassword);

  return data.employee;
}

before(async () => {
  const result = await registerOrganization({
    name: `Manager API Test ${stamp}`,
    email: `mgr.org.${stamp}@test.test`,
    adminEmail: email('admin'),
    adminPassword: temporaryPassword,
    adminFullName: 'Mgr Test Admin',
  });

  organizationId = result.organization.id;
  admin = result.admin;

  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  await changePassword(admin.userId, organizationId, temporaryPassword, permanentPassword);
  adminToken = await login(email('admin'));

  manager = await createAccount('/api/employees/managers', 'manager', 'MGR-1');
  otherManager = await createAccount('/api/employees/managers', 'othermanager', 'MGR-2');
  alice = await createAccount('/api/employees', 'alice', 'EMP-A', manager.id);
  bob = await createAccount('/api/employees', 'bob', 'EMP-B', manager.id);
  carol = await createAccount('/api/employees', 'carol', 'EMP-C', otherManager.id);

  managerToken = await login(email('manager'));
  otherManagerToken = await login(email('othermanager'));
  aliceToken = await login(email('alice'));
  bobToken = await login(email('bob'));
  carolToken = await login(email('carol'));

  const type = await api('/api/leave/types', {
    method: 'POST',
    token: adminToken,
    body: { name: `Annual ${stamp}`, daysPerYear: 20, isPaid: true },
  });

  assert.equal(type.response.status, 201);
  leaveTypeId = type.data.type.id;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }

  if (organizationId) {
    const client = await pool.connect();

    try {
      await client.query('ALTER TABLE leave_requests DISABLE TRIGGER USER');

      const wipe = (sql) => client.query(sql, [organizationId]);

      await wipe('DELETE FROM leave_requests WHERE organization_id = $1');
      await client.query('ALTER TABLE leave_requests ENABLE TRIGGER USER');

      await wipe('DELETE FROM notifications WHERE organization_id = $1');
      await wipe('DELETE FROM task_status_history WHERE organization_id = $1');
      await wipe('DELETE FROM task_assignments WHERE organization_id = $1');
      await wipe('DELETE FROM tasks WHERE organization_id = $1');
      await wipe('DELETE FROM session_breaks WHERE organization_id = $1');
      await wipe('DELETE FROM work_sessions WHERE organization_id = $1');
      await wipe('DELETE FROM leave_balances WHERE organization_id = $1');
      await wipe('UPDATE employees SET manager_id = NULL WHERE organization_id = $1');
      await wipe('DELETE FROM employees WHERE organization_id = $1');
      await wipe('DELETE FROM users WHERE organization_id = $1');
      await wipe('DELETE FROM leave_types WHERE organization_id = $1');
      await wipe('DELETE FROM organizations WHERE id = $1');
    } finally {
      client.release();
    }
  }

  await pool.end();
});

// ---------------------------------------------------------------------------
// Feature 1: manager account creation and login
// ---------------------------------------------------------------------------
test('HR Admin creates a manager account that can log in with the manager role', async () => {
  assert.equal(manager.role, 'manager');

  const { response, data } = await api('/api/auth/login', {
    method: 'POST',
    body: { email: email('manager'), password: permanentPassword },
  });

  assert.equal(response.status, 200);
  assert.equal(data.user.role, 'manager');
  assert.equal(data.user.mustChangePassword, false);
});

test('A new manager must change the temporary password first', async () => {
  const mail = email('freshmanager');
  const created = await api('/api/employees/managers', {
    method: 'POST',
    token: adminToken,
    body: { email: mail, password: temporaryPassword, employeeCode: 'MGR-F', fullName: 'Fresh' },
  });

  assert.equal(created.response.status, 201);
  assert.equal(created.data.mustChangePassword, true);

  const loggedIn = await api('/api/auth/login', {
    method: 'POST',
    body: { email: mail, password: temporaryPassword },
  });

  assert.equal(loggedIn.data.user.mustChangePassword, true);

  const blocked = await api('/api/manager/dashboard', { token: loggedIn.data.token });

  assert.equal(blocked.response.status, 403);
  assert.equal(blocked.data.mustChangePassword, true);
});

test('Only HR Admin can create managers, and the role cannot be chosen by the client', async () => {
  for (const token of [managerToken, aliceToken]) {
    const { response } = await api('/api/employees/managers', {
      method: 'POST',
      token,
      body: { email: email('x'), password: temporaryPassword, employeeCode: 'X', fullName: 'X' },
    });

    assert.equal(response.status, 403);
  }

  const { response } = await api('/api/employees', {
    method: 'POST',
    token: adminToken,
    body: {
      email: email('sneaky'),
      password: temporaryPassword,
      employeeCode: 'SNK',
      fullName: 'Sneaky',
      role: 'manager',
    },
  });

  assert.equal(response.status, 400);
});

// ---------------------------------------------------------------------------
// Access control
// ---------------------------------------------------------------------------
test('Manager endpoints reject unauthenticated, employee and HR Admin callers', async () => {
  const paths = [
    '/api/manager/dashboard',
    '/api/manager/team/attendance/live',
    '/api/manager/team/attendance',
    '/api/manager/team/leave',
    '/api/manager/team/leave-balances',
    '/api/manager/team/tasks',
    `/api/manager/team/${alice.id}`,
    `/api/manager/team/${alice.id}/attendance`,
  ];

  for (const path of paths) {
    assert.equal((await api(path)).response.status, 401, path);
    assert.equal((await api(path, { token: aliceToken })).response.status, 403, path);
    assert.equal((await api(path, { token: adminToken })).response.status, 403, path);
  }
});

// ---------------------------------------------------------------------------
// Feature 2: team attendance (live + history)
// ---------------------------------------------------------------------------
test('Manager sees live attendance only for their own direct reports', async () => {
  assert.equal(
    (await api('/api/attendance/start', { method: 'POST', token: aliceToken })).response.status,
    201
  );
  assert.equal(
    (await api('/api/attendance/start', { method: 'POST', token: carolToken })).response.status,
    201
  );

  let { response, data } = await api('/api/manager/team/attendance/live', { token: managerToken });

  assert.equal(response.status, 200);
  assert.match(data.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(data.members.map((m) => m.fullName).sort(), ['Mgr Test alice', 'Mgr Test bob']);
  assert.deepEqual(data.summary, { working: 1, onBreak: 0, notStarted: 1 });

  const aliceRow = data.members.find((m) => m.employeeId === alice.id);
  assert.equal(aliceRow.state, 'working');
  assert.ok(aliceRow.sessionStartedAt);

  // Alice takes a break.
  await api('/api/attendance/break/start', { method: 'POST', token: aliceToken });
  ({ data } = await api('/api/manager/team/attendance/live', { token: managerToken }));
  assert.equal(data.members.find((m) => m.employeeId === alice.id).state, 'on_break');
  assert.deepEqual(data.summary, { working: 0, onBreak: 1, notStarted: 1 });

  // The other manager only sees Carol.
  ({ data } = await api('/api/manager/team/attendance/live', { token: otherManagerToken }));
  assert.deepEqual(
    data.members.map((m) => m.employeeId),
    [carol.id]
  );
});

test('Live attendance rejects an invalid date', async () => {
  const { response } = await api('/api/manager/team/attendance/live?date=2026-13-45', {
    token: managerToken,
  });

  assert.equal(response.status, 400);
});

test('Manager views attendance history for the team and for one report', async () => {
  await api('/api/attendance/end', { method: 'POST', token: aliceToken });
  await api('/api/attendance/start', { method: 'POST', token: bobToken });
  await api('/api/attendance/end', { method: 'POST', token: bobToken });

  let { response, data } = await api('/api/manager/team/attendance', { token: managerToken });

  assert.equal(response.status, 200);
  assert.equal(data.count, 2);
  assert.ok(data.sessions.every((s) => [alice.id, bob.id].includes(s.employeeId)));
  assert.ok(!data.sessions.some((s) => s.employeeId === carol.id));

  ({ response, data } = await api(`/api/manager/team/${alice.id}/attendance`, {
    token: managerToken,
  }));

  assert.equal(response.status, 200);
  assert.equal(data.count, 1);
  assert.equal(data.sessions[0].employeeId, alice.id);
  assert.equal(data.sessions[0].isOpen, false);

  // Date range filter: a window in the past returns nothing, and `to` is inclusive.
  ({ data } = await api('/api/manager/team/attendance?from=2000-01-01&to=2000-01-02', {
    token: managerToken,
  }));
  assert.equal(data.count, 0);

  const day = new Date().toISOString().slice(0, 10);
  ({ data } = await api(`/api/manager/team/attendance?from=${day}&to=${day}`, {
    token: managerToken,
  }));
  assert.equal(data.count, 2);
});

test('Manager cannot read attendance of someone outside their team', async () => {
  for (const id of [carol.id, admin.id, otherManager.id, 999999999]) {
    const { response } = await api(`/api/manager/team/${id}/attendance`, { token: managerToken });
    assert.equal(response.status, 404, `employee ${id}`);
  }

  const filtered = await api(`/api/manager/team/attendance?employeeId=${carol.id}`, {
    token: managerToken,
  });

  assert.equal(filtered.response.status, 404);
});

test('Attendance history validates its filters', async () => {
  for (const query of [
    'from=bad',
    'to=2026-02-30',
    'from=2026-05-02&to=2026-05-01',
    'limit=0',
    'limit=abc',
    'employeeId=-1',
  ]) {
    const { response } = await api(`/api/manager/team/attendance?${query}`, {
      token: managerToken,
    });
    assert.equal(response.status, 400, query);
  }

  const badId = await api('/api/manager/team/abc/attendance', { token: managerToken });
  assert.equal(badId.response.status, 400);
});

// ---------------------------------------------------------------------------
// Feature 3: team tasks (assignment already existed; verify end to end)
// ---------------------------------------------------------------------------
test('Manager assigns tasks to direct reports only, and sees team tasks', async () => {
  const created = await api('/api/tasks', {
    method: 'POST',
    token: managerToken,
    body: {
      title: 'Overdue report',
      priority: 'high',
      dueDate: '2000-01-01',
      employeeIds: [alice.id],
    },
  });

  assert.equal(created.response.status, 201);
  aliceTaskAssignmentId = created.data.task.assignments[0].id;

  const second = await api('/api/tasks', {
    method: 'POST',
    token: managerToken,
    body: { title: 'Future task', dueDate: '2999-01-01', employeeIds: [alice.id, bob.id] },
  });

  assert.equal(second.response.status, 201);

  const forbidden = await api('/api/tasks', {
    method: 'POST',
    token: managerToken,
    body: { title: 'Not my team', employeeIds: [carol.id] },
  });

  assert.equal(forbidden.response.status, 403);

  // The employee is notified.
  const notes = await api('/api/notifications', { token: aliceToken });
  assert.ok(notes.data.notifications.some((n) => n.type === 'task_assigned'));

  const list = await api('/api/manager/team/tasks', { token: managerToken });

  assert.equal(list.response.status, 200);
  assert.equal(list.data.count, 3);
  assert.ok(list.data.tasks.every((t) => [alice.id, bob.id].includes(t.employeeId)));

  const overdue = await api('/api/manager/team/tasks?overdue=true', { token: managerToken });
  assert.equal(overdue.data.count, 1);
  assert.equal(overdue.data.tasks[0].title, 'Overdue report');
  assert.equal(overdue.data.tasks[0].isOverdue, true);

  const notOverdue = await api('/api/manager/team/tasks?overdue=false', { token: managerToken });
  assert.equal(notOverdue.data.count, 2);

  const forBob = await api(`/api/manager/team/tasks?employeeId=${bob.id}`, { token: managerToken });
  assert.equal(forBob.data.count, 1);

  // Other manager sees none of these.
  const other = await api('/api/manager/team/tasks', { token: otherManagerToken });
  assert.equal(other.data.count, 0);
});

test('Team tasks filter by status and reject invalid filters', async () => {
  await api(`/api/tasks/assignments/${aliceTaskAssignmentId}/status`, {
    method: 'PATCH',
    token: aliceToken,
    body: { status: 'done' },
  });

  const done = await api('/api/manager/team/tasks?status=done', { token: managerToken });
  assert.equal(done.data.count, 1);

  // A finished task is no longer overdue.
  const overdue = await api('/api/manager/team/tasks?overdue=true', { token: managerToken });
  assert.equal(overdue.data.count, 0);

  for (const query of ['status=nope', 'overdue=maybe', 'employeeId=x']) {
    const { response } = await api(`/api/manager/team/tasks?${query}`, { token: managerToken });
    assert.equal(response.status, 400, query);
  }
});

// ---------------------------------------------------------------------------
// Feature 4: team leave (requests, calendar, balances) + review
// ---------------------------------------------------------------------------
test('Manager sees team leave in every status and can review it', async () => {
  const todayRow = await pool.query('SELECT CURRENT_DATE::text AS d');
  const today = todayRow.rows[0].d;
  const leaveYear = Number(today.slice(0, 4));

  const submit = (token, startDate, endDate, days) =>
    api('/api/leave/requests', {
      method: 'POST',
      token,
      body: {
        leaveTypeId,
        startDate,
        endDate,
        days,
        dailyAllocations: [{ date: startDate, days }],
        reason: 'Test',
      },
    });

  const aliceToday = await submit(aliceToken, today, today, 1);
  assert.equal(aliceToday.response.status, 201, JSON.stringify(aliceToday.data));

  const bobLater = await submit(bobToken, `${leaveYear}-12-30`, `${leaveYear}-12-30`, 1);
  assert.equal(bobLater.response.status, 201, JSON.stringify(bobLater.data));

  const carolReq = await submit(carolToken, today, today, 1);
  assert.equal(carolReq.response.status, 201);

  // All statuses by default; Carol (other team) never appears.
  let { response, data } = await api('/api/manager/team/leave', { token: managerToken });

  assert.equal(response.status, 200);
  assert.equal(data.count, 2);
  assert.ok(data.requests.every((r) => r.status === 'pending'));
  assert.ok(!data.requests.some((r) => r.employeeId === carol.id));
  assert.ok(data.requests[0].leaveType);
  assert.ok(data.requests[0].employeeName);

  // Dashboard: 2 pending, nobody on leave yet.
  ({ data } = await api('/api/manager/dashboard', { token: managerToken }));
  assert.equal(data.dashboard.leave.pendingRequests, 2);
  assert.equal(data.dashboard.leave.onLeaveToday, 0);

  // Manager approves Alice's request, and cannot touch Carol's.
  const approve = await api(`/api/leave/requests/${aliceToday.data.request.id}/review`, {
    method: 'PATCH',
    token: managerToken,
    body: { decision: 'approved', note: 'Enjoy' },
  });
  assert.equal(approve.response.status, 200);

  const foreign = await api(`/api/leave/requests/${carolReq.data.request.id}/review`, {
    method: 'PATCH',
    token: managerToken,
    body: { decision: 'approved' },
  });
  assert.ok([403, 404].includes(foreign.response.status));

  const reject = await api(`/api/leave/requests/${bobLater.data.request.id}/review`, {
    method: 'PATCH',
    token: managerToken,
    body: { decision: 'rejected', note: 'Coverage' },
  });
  assert.equal(reject.response.status, 200);

  // Filters.
  ({ data } = await api('/api/manager/team/leave?status=approved', { token: managerToken }));
  assert.equal(data.count, 1);
  assert.equal(data.requests[0].employeeId, alice.id);

  ({ data } = await api('/api/manager/team/leave?status=rejected', { token: managerToken }));
  assert.equal(data.count, 1);

  ({ data } = await api(`/api/manager/team/leave?from=${today}&to=${today}`, {
    token: managerToken,
  }));
  assert.equal(data.count, 1, 'only Alice is out today');

  ({ data } = await api(`/api/manager/team/leave?employeeId=${bob.id}`, { token: managerToken }));
  assert.equal(data.count, 1);

  // Dashboard now shows Alice on leave today.
  ({ data } = await api('/api/manager/dashboard', { token: managerToken }));
  assert.equal(data.dashboard.leave.pendingRequests, 0);
  assert.equal(data.dashboard.leave.onLeaveToday, 1);

  for (const query of ['status=bogus', 'from=nope', 'from=2026-05-02&to=2026-05-01']) {
    const bad = await api(`/api/manager/team/leave?${query}`, { token: managerToken });
    assert.equal(bad.response.status, 400, query);
  }
});

test('Manager sees leave balances for direct reports only', async () => {
  const { response, data } = await api(`/api/manager/team/leave-balances?year=${year}`, {
    token: managerToken,
  });

  assert.equal(response.status, 200);
  assert.equal(data.year, year);

  const names = new Set(data.balances.map((b) => b.fullName));
  assert.ok(names.has('Mgr Test alice'));
  assert.ok(names.has('Mgr Test bob'));
  assert.ok(!names.has('Mgr Test carol'));

  const aliceBalance = data.balances.find(
    (b) => b.fullName === 'Mgr Test alice' && b.leaveType === `Annual ${stamp}`
  );
  assert.equal(aliceBalance.usedDays, 1, 'approved day is deducted');

  const defaulted = await api('/api/manager/team/leave-balances', { token: managerToken });
  assert.equal(defaulted.data.year, year);

  for (const bad of ['year=abc', 'year=1800']) {
    const r = await api(`/api/manager/team/leave-balances?${bad}`, { token: managerToken });
    assert.equal(r.response.status, 400, bad);
  }
});

// ---------------------------------------------------------------------------
// Feature 5: team member detail
// ---------------------------------------------------------------------------
test('Manager opens a team member profile with attendance, tasks and leave', async () => {
  const { response, data } = await api(`/api/manager/team/${alice.id}`, { token: managerToken });

  assert.equal(response.status, 200);
  assert.equal(data.employee.id, alice.id);
  assert.equal(data.employee.managerId, manager.id);
  assert.equal(data.attendance.state, 'idle');
  assert.equal(data.tasks.totalTasks, 2);
  assert.equal(data.tasks.doneTasks, 1);
  assert.ok(data.leaveBalances.length >= 1);
  assert.equal(data.recentLeaveRequests.length, 1);
  assert.equal(data.recentLeaveRequests[0].status, 'approved');
});

test('Manager cannot open profiles of people outside their team', async () => {
  for (const id of [carol.id, admin.id, otherManager.id, manager.id, 999999999]) {
    const { response } = await api(`/api/manager/team/${id}`, { token: managerToken });
    assert.equal(response.status, 404, `employee ${id}`);
  }

  assert.equal((await api('/api/manager/team/0', { token: managerToken })).response.status, 400);
  assert.equal((await api('/api/manager/team/abc', { token: managerToken })).response.status, 400);
});

// ---------------------------------------------------------------------------
// Feature 6: dashboard
// ---------------------------------------------------------------------------
test('Manager dashboard summarises the team', async () => {
  const { response, data } = await api('/api/manager/dashboard', { token: managerToken });

  assert.equal(response.status, 200);

  const d = data.dashboard;
  assert.equal(d.manager.id, manager.id);
  assert.deepEqual(d.team, { total: 2, active: 2, onLeave: 0, inactive: 0 });
  assert.deepEqual(d.attendanceToday, { working: 0, onBreak: 0, notStarted: 2 });
  assert.deepEqual(d.tasks, { todo: 2, inProgress: 0, done: 1, overdue: 0 });
  assert.equal(typeof d.unreadNotifications, 'number');
});

test('A manager with no direct reports gets empty, valid responses', async () => {
  const lonely = await createAccount('/api/employees/managers', 'lonely', 'MGR-L');
  const token = await login(email('lonely'));

  const dashboard = await api('/api/manager/dashboard', { token });
  assert.equal(dashboard.response.status, 200);
  assert.equal(dashboard.data.dashboard.team.total, 0);
  assert.equal(dashboard.data.dashboard.manager.id, lonely.id);

  for (const path of ['attendance/live', 'attendance', 'leave', 'leave-balances', 'tasks']) {
    const { response } = await api(`/api/manager/team/${path}`, { token });
    assert.equal(response.status, 200, path);
  }
});

test('Deactivated reports disappear from live attendance but stay in the team count', async () => {
  const dave = await createAccount('/api/employees', 'dave', 'EMP-D', manager.id);

  let { data } = await api('/api/manager/team/attendance/live', { token: managerToken });
  assert.ok(data.members.some((m) => m.employeeId === dave.id));

  const del = await api(`/api/employees/${dave.id}`, { method: 'DELETE', token: adminToken });
  assert.equal(del.response.status, 200);

  ({ data } = await api('/api/manager/team/attendance/live', { token: managerToken }));
  assert.ok(!data.members.some((m) => m.employeeId === dave.id));

  ({ data } = await api('/api/manager/dashboard', { token: managerToken }));
  assert.equal(data.dashboard.team.inactive, 1);
});
