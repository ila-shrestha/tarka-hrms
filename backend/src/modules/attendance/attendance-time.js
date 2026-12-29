import { DateTime } from 'luxon';

// Parse a PostgreSQL time value such as "17:30:00".
function parseTime(time) {
  if (!time) return null;

  const [hour, minute, second = '0'] = time.split(':');

  return {
    hour: Number(hour),
    minute: Number(minute),
    second: Number(second),
  };
}

// Resolve a local date/time in an IANA timezone.
// DST gaps move forward; overlaps choose the earliest valid
// occurrence that satisfies the supplied anchor.
export function resolveLocalDateTime(date, time, timezone, anchor = null) {
  const parsed = parseTime(time);

  if (!parsed || !date || !timezone) return null;

  const [year, month, day] = date.split('-').map(Number);

  const local = DateTime.fromObject({ year, month, day, ...parsed }, { zone: timezone });

  if (!local.isValid) {
    throw new Error(`Invalid local date/time: ${local.invalidReason}`);
  }

  const candidates = local
    .getPossibleOffsets()
    .filter((candidate) => !anchor || candidate.toMillis() >= anchor.toMillis())
    .sort((a, b) => a.toMillis() - b.toMillis());

  return candidates[0] ?? null;
}

// Find the first occurrence of a local clock time at or after an anchor.
export function firstOccurrenceAtOrAfter(time, anchor, timezone) {
  if (!time || !anchor?.isValid) return null;

  for (let dayOffset = 0; dayOffset <= 2; dayOffset += 1) {
    const date = anchor.plus({ days: dayOffset }).toISODate();

    const occurrence = resolveLocalDateTime(date, time, timezone, anchor);

    if (occurrence) return occurrence;
  }

  return null;
}
