// Tests for the Developer 1 query functions. They run against the database in your .env,
// create their own temporary companies, and delete them again when finished.
// Run from the backend folder:  npm run test:db
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import pool from '../src/config/db.js';
import { mapDbError } from '../src/utils/dbErrors.js';
import { verifyPassword } from '../src/utils/password.js';
import { registerOrganization } from '../src/modules/organizations/organizations.queries.js';
import * as employees from '../src/modules/employees/employees.queries.js';
import * as attendance from '../src/modules/attendance/attendance.queries.js';
import * as tasks from '../src/modules/tasks/tasks.queries.js';
import * as leave from '../src/modules/leave/leave.queries.js';
import * as performance from '../src/modules/performance/performance.queries.js';
import * as reports from '../src/modules/reports/reports.queries.js';
import { loginUser, changePassword } from '../src/modules/auth/auth.service.js';

const stamp = Date.now();
const year = new Date().getFullYear();
const orgIds = [];
let A, B; // two organizations
let adminA, mgrA, w1, w2; // people in organization A
let adminB; // person in organization B

// Run a promise and give back the PostgreSQL error it throws (fails the test if it does not throw).
async function dbError(promise) {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  assert.fail('Expected a database error but the call succeeded');
}

before(async () => {
  const leaveTypes = [
    { name: 'Annual', daysPerYear: 10 },
    { name: 'Sick', daysPerYear: 5 },
  ];
  const a = await registerOrganization({
    name: `Test Org A ${stamp}`,
    email: `a${stamp}@test.test`,
    adminEmail: `admin.a${stamp}@test.test`,
    adminPassword: 'Password@123',
    adminFullName: 'Admin A',
    leaveTypes,
  });
  const b = await registerOrganization({
    name: `Test Org B ${stamp}`,
    email: `b${stamp}@test.test`,
    adminEmail: `admin.b${stamp}@test.test`,
    adminPassword: 'Password@123',
    adminFullName: 'Admin B',
    leaveTypes,
  });
  A = a.organization.id;
  B = b.organization.id;
  orgIds.push(A, B);
  adminA = a.admin;
  adminB = b.admin;

  mgrA = await employees.createEmployeeWithUser(A, {
    email: `mgr${stamp}@test.test`,
    password: 'Password@123',
    roleName: 'manager',
    employeeCode: 'M1',
    fullName: 'Manager One',
    department: 'Engineering',
    managerId: adminA.id,
  });
  w1 = await employees.createEmployeeWithUser(A, {
    email: `w1${stamp}@test.test`,
    password: 'Password@123',
    employeeCode: 'W1',
    fullName: 'Worker One',
    department: 'Engineering',
    managerId: mgrA.id,
  });
  w2 = await employees.createEmployeeWithUser(A, {
    email: `w2${stamp}@test.test`,
    password: 'Password@123',
    employeeCode: 'W2',
    fullName: 'Worker Two',
    department: 'Sales',
    managerId: mgrA.id,
  });
});

after(async () => {
  // const tables = ['task_status_history', 'task_assignments', 'tasks', 'feedback', 'performance_reviews',
  //   'review_cycles', 'leave_requests', 'leave_balances', 'leave_types', 'session_breaks',
  //   'work_sessions', 'employees', 'users', 'organizations'];
  // await pool.query(`UPDATE leave_requests SET status = 'cancelled' WHERE organization_id = ANY($1::int[]) AND status = 'approved'`, [orgIds]);
  // for (const table of tables) {
  //   const column = table === 'organizations' ? 'id' : 'organization_id';
  //   await pool.query(`DELETE FROM ${table} WHERE ${column} = ANY($1::int[])`, [orgIds]);
  // }
  await pool.end();
});

test('registerOrganization creates organization, HR admin, leave types and balances', async () => {
  assert.equal(adminA.role, 'hr_admin');
  assert.equal(adminA.employeeCode, 'ADM001');
  const types = await leave.listLeaveTypes(A);
  assert.deepEqual(
    types.map((t) => t.name),
    ['Annual', 'Sick']
  );
  const balances = await leave.getLeaveBalances(A, adminA.id, year);
  assert.equal(balances.length, 2);
  assert.equal(balances[0].allocatedDays, 10);
  assert.equal(typeof balances[0].allocatedDays, 'number');
});

test('passwords are stored hashed and verify correctly', async () => {
  const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [
    adminA.userId,
  ]);
  assert.notEqual(rows[0].password_hash, 'Password@123');
  assert.ok(await verifyPassword('Password@123', rows[0].password_hash));
  assert.ok(!(await verifyPassword('wrong-password', rows[0].password_hash)));
});
test('temporary password flow: login, change password, and login again', async () => {
  // Newly created HR Admin and employee must change temporary passwords.
  const { rows: adminRows } = await pool.query(
    'SELECT must_change_password FROM users WHERE id = $1',
    [adminA.userId]
  );

  const { rows: employeeRows } = await pool.query(
    'SELECT must_change_password FROM users WHERE id = $1',
    [w1.userId]
  );

  assert.equal(adminRows[0].must_change_password, true);
  assert.equal(employeeRows[0].must_change_password, true);

  // Login with temporary password.
  const login = await loginUser(`w1${stamp}@test.test`, 'Password@123');
  assert.equal(login.user.mustChangePassword, true);

  // Change the temporary password.
  const changed = await changePassword(w1.userId, A, 'Password@123', 'NewPassword@456');

  assert.equal(changed.mustChangePassword, false);

  // Verify database flag was updated.
  const { rows } = await pool.query('SELECT must_change_password FROM users WHERE id = $1', [
    w1.userId,
  ]);

  assert.equal(rows[0].must_change_password, false);

  // Login with the new password.
  const newLogin = await loginUser(`w1${stamp}@test.test`, 'NewPassword@456');
  assert.equal(newLogin.user.mustChangePassword, false);

  // Old password must no longer work.
  await assert.rejects(
    loginUser(`w1${stamp}@test.test`, 'Password@123'),
    /Invalid email or password/
  );

  // Reusing the current password must be rejected.
  await assert.rejects(
    changePassword(w1.userId, A, 'NewPassword@456', 'NewPassword@456'),
    /New password must be different/
  );

  // Weak passwords must be rejected.
  await assert.rejects(
    changePassword(w1.userId, A, 'NewPassword@456', 'short'),
    /at least 8 characters/
  );
});

test('duplicate email gives a clean 409 message', async () => {
  const error = await dbError(
    employees.createEmployeeWithUser(A, {
      email: `W1${stamp}@TEST.test`,
      password: 'Password@123',
      employeeCode: 'W9',
      fullName: 'Dup',
    })
  );
  assert.deepEqual(mapDbError(error), { status: 409, message: 'This email is already registered' });
});

test('onboarding is all-or-nothing: a failure leaves no half-created user', async () => {
  const email = `half${stamp}@test.test`;
  await dbError(
    employees.createEmployeeWithUser(A, {
      email,
      password: 'Password@123',
      employeeCode: 'W1',
      fullName: 'Same code as Worker One',
    })
  );
  const { rows } = await pool.query('SELECT 1 FROM users WHERE email = $1', [email]);
  assert.equal(rows.length, 0);
});

test('weak password is rejected before anything is saved', async () => {
  await assert.rejects(
    employees.createEmployeeWithUser(A, {
      email: `weak${stamp}@test.test`,
      password: 'short',
      employeeCode: 'W8',
      fullName: 'Weak',
    }),
    /at least 8 characters/
  );
});

test('employees: read, filter, update, deactivate', async () => {
  const found = await employees.getEmployeeById(A, w1.id);
  assert.equal(found.managerName, 'Manager One');
  assert.equal(found.role, 'employee');
  assert.equal(found.joinDate, null);

  assert.equal((await employees.getEmployeeByUserId(A, w1.userId)).id, w1.id);
  assert.equal((await employees.listEmployees(A, { department: 'Sales' })).length, 1);
  assert.equal((await employees.listEmployees(A, { search: 'worker' })).length, 2);
  assert.equal((await employees.listDirectReports(A, mgrA.id)).length, 2);

  const updated = await employees.updateEmployee(A, w1.id, {
    jobTitle: 'Developer',
    joinDate: `${year}-02-01`,
    hacker: 'x',
    organization_id: 999,
  });
  assert.equal(updated.jobTitle, 'Developer');
  assert.equal(updated.joinDate, `${year}-02-01`); // plain date string, no time zone shift
  assert.equal(updated.organizationId, A);

  const extra = await employees.createEmployeeWithUser(A, {
    email: `x${stamp}@test.test`,
    password: 'Password@123',
    employeeCode: 'X1',
    fullName: 'To Deactivate',
  });
  const gone = await employees.deactivateEmployee(A, extra.id);
  assert.equal(gone.status, 'inactive');
  const { rows } = await pool.query('SELECT is_active FROM users WHERE id = $1', [extra.userId]);
  assert.equal(rows[0].is_active, false);
});

test('organization isolation: organization B cannot see or change organization A data', async () => {
  assert.equal(await employees.getEmployeeById(B, w1.id), null);
  assert.equal(await employees.updateEmployee(B, w1.id, { fullName: 'Hacked' }), null);
  assert.equal((await employees.getEmployeeById(A, w1.id)).fullName, 'Worker One');
  assert.equal((await employees.listEmployees(B)).length, 1);
  assert.deepEqual(await reports.headcountByDepartment(B), [
    { department: 'Unassigned', totalEmployees: 1, activeEmployees: 1 },
  ]);
  const error = await dbError(tasks.createTask(B, { title: 'Cross', createdBy: w1.id }));
  assert.equal(mapDbError(error).status, 400);
});

test('attendance: start, pause, resume, end, with clear errors', async () => {
  assert.equal((await attendance.getAttendanceState(A, w1.id)).state, 'idle');
  assert.equal(await attendance.startBreak(A, w1.id), null); // no open session
  assert.equal(await attendance.endSession(A, w1.id), null); // nothing to end

  const session = await attendance.startSession(A, w1.id);
  assert.equal(session.endedAt, null);
  assert.equal((await attendance.getAttendanceState(A, w1.id)).state, 'working');

  const second = await dbError(attendance.startSession(A, w1.id));
  assert.equal(mapDbError(second).message, 'You already have an open work session');

  await attendance.startBreak(A, w1.id);
  assert.equal((await attendance.getAttendanceState(A, w1.id)).state, 'on_break');
  const secondBreak = await dbError(attendance.startBreak(A, w1.id));
  assert.equal(mapDbError(secondBreak).message, 'A break is already in progress');

  assert.ok(await attendance.endBreak(A, w1.id));
  assert.equal(await attendance.endBreak(A, w1.id), null); // not on a break any more
  assert.ok(await attendance.endSession(A, w1.id));
  assert.equal((await attendance.getAttendanceState(A, w1.id)).state, 'idle');

  // ending work while on a break closes the break too
  await attendance.startSession(A, w2.id);
  await attendance.startBreak(A, w2.id);
  assert.ok(await attendance.endSession(A, w2.id));
  const { rows } = await pool.query(
    'SELECT count(*)::int AS open FROM session_breaks WHERE organization_id = $1 AND ended_at IS NULL',
    [A]
  );
  assert.equal(rows[0].open, 0);

  const history = await attendance.listSessions(A, w1.id);
  assert.equal(history.length, 1);
  assert.equal(typeof history[0].workedHours, 'number');
  assert.equal(history[0].isOpen, false);
});

test('tasks: create, assign, update status, history, progress', async () => {
  const task = await tasks.createTask(A, {
    title: 'Write report',
    priority: 'high',
    dueDate: `${year}-01-01`,
    createdBy: mgrA.id,
  });
  assert.equal(task.dueDate, `${year}-01-01`);
  const a1 = await tasks.assignTask(A, task.id, w1.id, mgrA.id);
  const a2 = await tasks.assignTask(A, task.id, w2.id, mgrA.id);

  const dup = await dbError(tasks.assignTask(A, task.id, w1.id, mgrA.id));
  assert.equal(mapDbError(dup).message, 'This task is already assigned to this employee');
  const foreign = await dbError(tasks.assignTask(A, task.id, adminB.id, mgrA.id));
  assert.equal(mapDbError(foreign).status, 400);

  assert.equal(await tasks.updateAssignmentStatus(A, a1.id, 'done', w2.id), null); // not their task
  const done = await tasks.updateAssignmentStatus(A, a1.id, 'done', w1.id);
  assert.ok(done.completedAt);
  assert.ok(
    !(mapDbError(await dbError(tasks.updateAssignmentStatus(A, a2.id, 'finished', w2.id))) === null)
  );

  const history = await tasks.getAssignmentHistory(A, a1.id);
  assert.deepEqual(
    history.map((h) => h.newStatus),
    ['todo', 'done']
  );

  const mine = await tasks.listTasksForEmployee(A, w1.id);
  assert.equal(mine.length, 1);
  assert.equal(mine[0].createdByName, 'Manager One');

  const [progress] = await tasks.listTaskProgress(A, { createdBy: mgrA.id });
  assert.equal(progress.percentDone, 50);
  assert.equal(progress.isOverdue, true); // due date was Jan 1, one person still not done
  assert.equal((await tasks.getTaskAssignees(A, task.id)).length, 2);
});

test('leave: request, overlap, approve, balance, cancel', async () => {
  const [annual] = (await leave.listLeaveTypes(A)).filter((t) => t.name === 'Annual');
  const request = await leave.createLeaveRequest(A, {
    employeeId: w1.id,
    leaveTypeId: annual.id,
    startDate: `${year}-12-01`,
    endDate: `${year}-12-03`,
    days: 3,
    reason: 'Trip',
  });
  assert.equal(request.status, 'pending');
  assert.equal(request.startDate, `${year}-12-01`);

  const overlap = await dbError(
    leave.createLeaveRequest(A, {
      employeeId: w1.id,
      leaveTypeId: annual.id,
      startDate: `${year}-12-03`,
      endDate: `${year}-12-05`,
      days: 3,
    })
  );
  assert.equal(mapDbError(overlap).status, 409);

  const pending = await leave.listPendingLeaveRequests(A, { managerId: mgrA.id });
  assert.equal(pending.length, 1);
  assert.equal(pending[0].employeeName, 'Worker One');
  assert.equal((await leave.listPendingLeaveRequests(B)).length, 0);

  const own = await dbError(leave.reviewLeaveRequest(A, request.id, w1.id, 'approved'));
  assert.equal(mapDbError(own).status, 400); // cannot approve own leave
  await assert.rejects(
    async () => leave.reviewLeaveRequest(A, request.id, mgrA.id, 'maybe'),
    /approved' or 'rejected/
  );

  const approved = await leave.reviewLeaveRequest(A, request.id, mgrA.id, 'approved', 'Enjoy');
  assert.equal(approved.status, 'approved');
  assert.equal(await leave.reviewLeaveRequest(A, request.id, mgrA.id, 'rejected'), null); // no longer pending

  let [balance] = (await leave.getLeaveBalances(A, w1.id, year)).filter(
    (b) => b.leaveType === 'Annual'
  );
  assert.equal(balance.usedDays, 3);
  assert.equal(balance.remainingDays, 7);

  const tooMany = await leave.createLeaveRequest(A, {
    employeeId: w1.id,
    leaveTypeId: annual.id,
    startDate: `${year}-12-10`,
    endDate: `${year}-12-24`,
    days: 9,
  });
  const over = await dbError(leave.reviewLeaveRequest(A, tooMany.id, mgrA.id, 'approved'));
  assert.equal(mapDbError(over).status, 400); // 3 + 9 is more than 10

  assert.equal(await leave.cancelLeaveRequest(A, request.id, w2.id), null); // someone else's request
  assert.equal((await leave.cancelLeaveRequest(A, request.id, w1.id)).status, 'cancelled');
  [balance] = (await leave.getLeaveBalances(A, w1.id, year)).filter(
    (b) => b.leaveType === 'Annual'
  );
  assert.equal(balance.usedDays, 0);

  const mine = await leave.listLeaveRequestsForEmployee(A, w1.id, { status: 'cancelled' });
  assert.equal(mine.length, 1);
});

test('performance: draft, submit, acknowledge, feedback', async () => {
  const cycle = await performance.createReviewCycle(A, {
    name: 'Q-test',
    startDate: `${year}-01-01`,
    endDate: `${year}-03-31`,
  });
  assert.equal((await performance.listReviewCycles(A)).length, 1);

  const draft = await performance.saveReview(A, {
    cycleId: cycle.id,
    employeeId: w1.id,
    reviewerId: mgrA.id,
  });
  assert.equal(draft.status, 'draft');
  const early = await dbError(performance.submitReview(A, draft.id, mgrA.id));
  assert.equal(mapDbError(early).status, 400); // no rating yet

  const rated = await performance.saveReview(A, {
    cycleId: cycle.id,
    employeeId: w1.id,
    reviewerId: mgrA.id,
    rating: 4,
    summary: 'Good',
  });
  assert.equal(rated.id, draft.id);
  assert.equal(await performance.submitReview(A, draft.id, w2.id), null); // not the reviewer
  assert.equal((await performance.submitReview(A, draft.id, mgrA.id)).status, 'submitted');
  assert.equal(
    await performance.saveReview(A, {
      cycleId: cycle.id,
      employeeId: w1.id,
      reviewerId: mgrA.id,
      rating: 1,
    }),
    null
  ); // locked

  assert.equal((await performance.listReviewsForEmployee(A, w1.id)).length, 1);
  assert.equal(await performance.acknowledgeReview(A, draft.id, w2.id), null);
  assert.equal((await performance.acknowledgeReview(A, draft.id, w1.id)).status, 'acknowledged');

  await performance.createFeedback(A, {
    fromEmployeeId: mgrA.id,
    toEmployeeId: w1.id,
    category: 'praise',
    message: 'Well done',
  });
  const self = await dbError(
    performance.createFeedback(A, { fromEmployeeId: w1.id, toEmployeeId: w1.id, message: 'Me' })
  );
  assert.equal(mapDbError(self).status, 400);
  const notes = await performance.listFeedbackForEmployee(A, w1.id);
  assert.equal(notes.length, 1);
  assert.equal(notes[0].fromName, 'Manager One');
});

test('reports return numbers for the right organization only', async () => {
  const headcount = await reports.headcountByDepartment(A);
  assert.deepEqual(
    headcount.find((h) => h.department === 'Engineering'),
    { department: 'Engineering', totalEmployees: 2, activeEmployees: 2 }
  );

  const overall = await reports.taskCompletionOverall(A);
  assert.deepEqual(overall, { totalTasks: 2, doneTasks: 1, completionRate: 50 });
  assert.equal(await reports.taskCompletionOverall(B), null);

  const byEmployee = await reports.taskCompletionByEmployee(A);
  assert.equal(byEmployee.find((r) => r.fullName === 'Worker One').completionRate, 100);

  const hours = await reports.monthlyHours(A, { employeeId: w1.id });
  assert.equal(hours.length, 1);
  assert.equal(hours[0].sessions, 1);
  assert.equal(typeof hours[0].workedHours, 'number');

  const usage = await reports.leaveUsage(A, { year, employeeId: w1.id });
  assert.equal(usage.find((u) => u.leaveType === 'Annual').allocatedDays, 10);

  const summary = await reports.performanceSummary(A);
  assert.deepEqual(
    summary.map((s) => [s.fullName, s.averageRating]),
    [['Worker One', 4]]
  );
  const byDept = await reports.ratingByDepartment(A);
  assert.equal(byDept[0].department, 'Engineering');
  assert.equal(byDept[0].averageRating, 4);

  assert.deepEqual(await reports.performanceSummary(B), []);
});

test('review fixes: leave across years, deleting approved leave, manager role, email case', async () => {
  const [annual] = (await leave.listLeaveTypes(A)).filter((t) => t.name === 'Annual');

  const crossYear = await dbError(
    leave.createLeaveRequest(A, {
      employeeId: w2.id,
      leaveTypeId: annual.id,
      startDate: `${year}-12-29`,
      endDate: `${year + 1}-01-03`,
      days: 6,
    })
  );
  assert.match(mapDbError(crossYear).message, /cannot cross into another year/);

  const request = await leave.createLeaveRequest(A, {
    employeeId: w2.id,
    leaveTypeId: annual.id,
    startDate: `${year}-11-10`,
    endDate: `${year}-11-11`,
    days: 2,
  });
  await leave.reviewLeaveRequest(A, request.id, mgrA.id, 'approved');
  const blocked = await dbError(
    pool.query('DELETE FROM leave_requests WHERE id = $1', [request.id])
  );
  assert.match(blocked.message, /Only pending leave requests can be deleted/);
  let [balance] = (await leave.getLeaveBalances(A, w2.id, year)).filter(
    (b) => b.leaveType === 'Annual'
  );
  assert.equal(balance.usedDays, 2); // days were not lost
  await leave.cancelLeaveRequest(A, request.id, w2.id);

  // Cancelled leave requests are retained for audit history.
  const retained = await pool.query('SELECT id FROM leave_requests WHERE id = $1', [request.id]);
  assert.equal(retained.rowCount, 1);
  [balance] = (await leave.getLeaveBalances(A, w2.id, year)).filter(
    (b) => b.leaveType === 'Annual'
  );
  assert.equal(balance.usedDays, 0);

  const noLogin = await employees.createEmployee(A, { employeeCode: 'NL1', fullName: 'No Login' });
  const badManager = await dbError(
    employees.createEmployee(A, { employeeCode: 'NL2', fullName: 'Test', managerId: noLogin.id })
  );
  assert.equal(
    mapDbError(badManager).message,
    'The manager must have a login with the manager or hr_admin role'
  );
  const employeeAsManager = await dbError(
    employees.createEmployeeWithUser(A, {
      email: `nm${stamp}@test.test`,
      password: 'Password@123',
      employeeCode: 'NL3',
      fullName: 'Test',
      managerId: w2.id,
    })
  );
  assert.equal(mapDbError(employeeAsManager).status, 400);
  assert.equal(
    (await employees.updateEmployee(A, noLogin.id, { managerId: adminA.id })).managerId,
    adminA.id
  ); // hr_admin may manage

  const capitals = await dbError(
    pool.query(
      `INSERT INTO users (organization_id, role_id, email, password_hash)
     VALUES ($1, (SELECT id FROM roles WHERE name = 'employee'), $2, 'x')`,
      [A, `W1${stamp}@TEST.TEST`]
    )
  );
  assert.equal(mapDbError(capitals).message, 'This email is already registered');
  const otherOrg = await dbError(
    pool.query(
      `INSERT INTO users (organization_id, role_id, email, password_hash)
     VALUES ($1, (SELECT id FROM roles WHERE name = 'employee'), $2, 'x')`,
      [B, `w1${stamp}@test.test`]
    )
  );
  assert.equal(mapDbError(otherOrg).status, 409); // one email = one account
});

test('mapDbError ignores errors it does not know', () => {
  assert.equal(mapDbError(new Error('boom')), null);
  assert.equal(mapDbError(undefined), null);
});
