import { test } from 'node:test';
import assert from 'node:assert/strict';
import { authorizeRoles } from '../src/middlewares/authorize-roles.js';

function mockResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
}

test('HR Admin is allowed when role is permitted', () => {
  const req = { user: { role: 'hr_admin' } };
  const res = mockResponse();
  let nextCalled = false;

  authorizeRoles('hr_admin')(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(res.statusCode, 200);
});

test('Manager is allowed when role is permitted', () => {
  const req = { user: { role: 'manager' } };
  const res = mockResponse();
  let nextCalled = false;

  authorizeRoles('hr_admin', 'manager')(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
});

test('Employee is allowed when role is permitted', () => {
  const req = { user: { role: 'employee' } };
  const res = mockResponse();
  let nextCalled = false;

  authorizeRoles('hr_admin', 'manager', 'employee')(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
});

test('Employee is blocked from HR Admin-only access', () => {
  const req = { user: { role: 'employee' } };
  const res = mockResponse();
  let nextCalled = false;

  authorizeRoles('hr_admin')(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
});

test('Unauthenticated user is rejected', () => {
  const req = {};
  const res = mockResponse();
  let nextCalled = false;

  authorizeRoles('hr_admin')(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
});
