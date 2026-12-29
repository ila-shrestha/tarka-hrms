import test from 'node:test';
import assert from 'node:assert/strict';

import { resolveWorkdayCutoff } from '../src/modules/attendance/attendance-workdays.queries.js';

const context = {
  timezone: 'Asia/Kathmandu',
  defaultGraceMinutes: 30,
  defaultTargetMinutes: 360,
  flexibleDayCutoffTime: '03:30:00',
};

const workDate = '2026-12-24';

test('Fixed shift without explicit cutoff uses same-day shift end plus grace', () => {
  const cutoff = resolveWorkdayCutoff(
    workDate,
    {
      isFlexible: false,
      startTime: '09:00:00',
      endTime: '17:00:00',
      graceMinutes: 30,
    },
    '04:00:00',
    '04:00:00',
    context
  );

  assert.equal(cutoff.toISOString(), '2026-12-24T11:45:00.000Z');
});

test('Explicit cutoff on the same day replaces grace', () => {
  const cutoff = resolveWorkdayCutoff(
    workDate,
    {
      isFlexible: false,
      startTime: '09:00:00',
      endTime: '17:00:00',
      graceMinutes: 30,
      cutoffTime: '18:00:00',
    },
    '04:00:00',
    '04:00:00',
    context
  );

  assert.equal(cutoff.toISOString(), '2026-12-24T12:15:00.000Z');
});

test('Explicit cutoff before shift end rolls to the following day', () => {
  const cutoff = resolveWorkdayCutoff(
    workDate,
    {
      isFlexible: false,
      startTime: '09:00:00',
      endTime: '17:00:00',
      graceMinutes: 30,
      cutoffTime: '02:00:00',
    },
    '04:00:00',
    '04:00:00',
    context
  );

  assert.equal(cutoff.toISOString(), '2026-12-24T20:15:00.000Z');
});

test('Overnight fixed shift calculates cutoff after next-day shift end', () => {
  const cutoff = resolveWorkdayCutoff(
    workDate,
    {
      isFlexible: false,
      startTime: '22:00:00',
      endTime: '06:00:00',
      graceMinutes: 30,
    },
    '08:00:00',
    '08:00:00',
    context
  );

  assert.equal(cutoff.toISOString(), '2026-12-25T00:45:00.000Z');
});

test('Flexible cutoff before boundary resolves on the following day', () => {
  const cutoff = resolveWorkdayCutoff(workDate, null, '04:00:00', '04:00:00', context);

  assert.equal(cutoff.toISOString(), '2026-12-24T21:45:00.000Z');
});

test('Flexible cutoff after boundary resolves on the same day', () => {
  const cutoff = resolveWorkdayCutoff(workDate, null, '04:00:00', '04:00:00', {
    ...context,
    flexibleDayCutoffTime: '10:00:00',
  });

  assert.equal(cutoff.toISOString(), '2026-12-24T04:15:00.000Z');
});

test('Flexible cutoff is rejected when it exceeds the next workday boundary', () => {
  const cutoff = resolveWorkdayCutoff(workDate, null, '04:00:00', '03:00:00', {
    ...context,
    flexibleDayCutoffTime: '03:30:00',
  });

  assert.equal(cutoff, null);
});

test('Flexible cutoff is rejected when it cannot accommodate the target', () => {
  const cutoff = resolveWorkdayCutoff(workDate, null, '04:00:00', '04:00:00', {
    ...context,
    flexibleDayCutoffTime: '04:30:00',
  });

  assert.equal(cutoff, null);
});

test('Fixed shift with equal start and end times is rejected', () => {
  const cutoff = resolveWorkdayCutoff(
    workDate,
    {
      isFlexible: false,
      startTime: '09:00:00',
      endTime: '09:00:00',
    },
    '04:00:00',
    '04:00:00',
    context
  );

  assert.equal(cutoff, null);
});
