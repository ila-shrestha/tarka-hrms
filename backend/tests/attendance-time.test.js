import test from 'node:test';
import assert from 'node:assert/strict';
import { DateTime } from 'luxon';

import {
  resolveLocalDateTime,
  firstOccurrenceAtOrAfter,
} from '../src/modules/attendance/attendance-time.js';

test('Resolves a normal local date and time', () => {
  const result = resolveLocalDateTime('2026-12-24', '17:30:00', 'Asia/Kathmandu');

  assert.equal(result.toISO(), '2026-12-24T17:30:00.000+05:45');
});

test('Flexible cutoff before boundary rolls to the following day', () => {
  const boundary = resolveLocalDateTime('2026-12-24', '04:00:00', 'Asia/Kathmandu');

  const cutoff = firstOccurrenceAtOrAfter('03:30:00', boundary, 'Asia/Kathmandu');

  assert.equal(cutoff.toISO(), '2026-12-25T03:30:00.000+05:45');
});

test('Flexible cutoff after boundary stays on the same day', () => {
  const boundary = resolveLocalDateTime('2026-12-24', '04:00:00', 'Asia/Kathmandu');

  const cutoff = firstOccurrenceAtOrAfter('10:00:00', boundary, 'Asia/Kathmandu');

  assert.equal(cutoff.toISO(), '2026-12-24T10:00:00.000+05:45');
});

test('DST gap moves a nonexistent local time forward', () => {
  const result = resolveLocalDateTime('2026-03-08', '02:30:00', 'America/New_York');

  assert.equal(result.toISO(), '2026-03-08T03:30:00.000-04:00');
});

test('DST overlap chooses the earliest valid occurrence', () => {
  const result = resolveLocalDateTime('2026-11-01', '01:30:00', 'America/New_York');

  assert.equal(result.toISO(), '2026-11-01T01:30:00.000-04:00');
});

test('DST overlap selects the later occurrence when the anchor requires it', () => {
  const anchor = DateTime.fromISO('2026-11-01T01:45:00-04:00', { setZone: true });

  const result = firstOccurrenceAtOrAfter('01:30:00', anchor, 'America/New_York');

  assert.equal(result.toISO(), '2026-11-01T01:30:00.000-05:00');
});
