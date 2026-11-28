import { many, one, pool } from '../../utils/query.js';

// Where is this employee right now?  { state: 'idle' | 'working' | 'on_break', ... }
export async function getAttendanceState(orgId, employeeId, db = pool) {
  const row = await one(
    `SELECT s.id AS session_id, s.started_at, b.id AS break_id, b.started_at AS break_started_at
       FROM work_sessions s
       LEFT JOIN session_breaks b ON b.work_session_id = s.id AND b.ended_at IS NULL
      WHERE s.organization_id = $1 AND s.employee_id = $2 AND s.ended_at IS NULL`,
    [orgId, employeeId],
    db
  );
  if (!row) return { state: 'idle' };
  return { state: row.breakId ? 'on_break' : 'working', ...row };
}

// START WORK. Throws a unique-violation error (23505) if a session is already open.
export function startSession(orgId, employeeId, db = pool) {
  return one(
    `INSERT INTO work_sessions (organization_id, employee_id) VALUES ($1, $2) RETURNING *`,
    [orgId, employeeId],
    db
  );
}

// PAUSE. Returns null if there is no open session. Throws 23505 if already on a break.
export function startBreak(orgId, employeeId, db = pool) {
  return one(
    `INSERT INTO session_breaks (organization_id, work_session_id)
     SELECT $1, s.id FROM work_sessions s
      WHERE s.organization_id = $1 AND s.employee_id = $2 AND s.ended_at IS NULL
     RETURNING *`,
    [orgId, employeeId],
    db
  );
}

// RESUME. Returns null if the employee is not on a break.
export function endBreak(orgId, employeeId, db = pool) {
  return one(
    `UPDATE session_breaks SET ended_at = NOW()
      WHERE organization_id = $1 AND ended_at IS NULL
        AND work_session_id IN (
              SELECT id FROM work_sessions
               WHERE organization_id = $1 AND employee_id = $2 AND ended_at IS NULL)
      RETURNING *`,
    [orgId, employeeId],
    db
  );
}

// END WORK. The database closes an open break at the same moment (trigger).
// Returns null if the employee has no open session.
export function endSession(orgId, employeeId, db = pool) {
  return one(
    `UPDATE work_sessions SET ended_at = NOW()
      WHERE organization_id = $1 AND employee_id = $2 AND ended_at IS NULL
      RETURNING *`,
    [orgId, employeeId],
    db
  );
}

// History with hours worked. `from` and `to` are optional dates or timestamps.
export function listSessions(orgId, employeeId, { from, to, limit = 31 } = {}, db = pool) {
  return many(
    `SELECT
     work_session_id AS id,
     organization_id,
     employee_id,
     started_at,
     ended_at,
     is_open,
     break_hours,
     worked_hours
   FROM work_session_hours
      WHERE organization_id = $1 AND employee_id = $2
        AND ($3::timestamptz IS NULL OR started_at >= $3)
        AND ($4::timestamptz IS NULL OR started_at <  $4)
      ORDER BY started_at DESC
      LIMIT $5`,
    [orgId, employeeId, from ?? null, to ?? null, Math.min(limit, 200)],
    db
  );
}
