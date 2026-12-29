
import { many, one, pool } from '../../utils/query.js';

// Every query here is scoped to ONE organization and ONE manager's direct reports
// (employees.manager_id = managerId). Nothing here can return another team's data.

// The database's current date, so "today" matches the same clock used by every query.
export async function getToday(db = pool) {
  const row = await one(`SELECT CURRENT_DATE AS today`, [], db);
  return row.today;
}

// Live attendance for every active direct report, plus hours worked on `date`.
// state: 'idle' (no open session) | 'working' | 'on_break'
export function listTeamLiveAttendance(orgId, managerId, date = null, db = pool) {
  return many(
    `SELECT e.id AS employee_id, e.full_name, e.employee_code, e.department, e.job_title,
            e.status AS employee_status,
            CASE WHEN os.session_id IS NULL THEN 'idle'
                 WHEN ob.id IS NOT NULL     THEN 'on_break'
                 ELSE 'working' END AS state,
            os.started_at AS session_started_at,
            ob.started_at AS break_started_at,
            COALESCE(d.sessions, 0)     AS sessions_on_date,
            COALESCE(d.worked_hours, 0) AS worked_hours,
            COALESCE(d.break_hours, 0)  AS break_hours
       FROM employees e
       LEFT JOIN LATERAL (
              SELECT s.id AS session_id, s.started_at
                FROM work_sessions s
               WHERE s.organization_id = e.organization_id
                 AND s.employee_id = e.id
                 AND s.ended_at IS NULL
               LIMIT 1
       ) os ON TRUE
       LEFT JOIN session_breaks ob
              ON ob.work_session_id = os.session_id
             AND ob.ended_at IS NULL
       LEFT JOIN LATERAL (
              SELECT COUNT(*) AS sessions,
                     ROUND(SUM(h.worked_hours), 2) AS worked_hours,
                     ROUND(SUM(h.break_hours), 2) AS break_hours
                FROM work_session_hours h
               WHERE h.organization_id = e.organization_id
                 AND h.employee_id = e.id
                 AND h.started_at >= COALESCE($3::date, CURRENT_DATE)
                 AND h.started_at < COALESCE($3::date, CURRENT_DATE) + 1
       ) d ON TRUE
      WHERE e.organization_id = $1
        AND e.manager_id = $2
        AND e.status NOT IN ('inactive', 'on_leave')
      ORDER BY e.full_name`,
    [orgId, managerId, date],
    db
  );
}

// Work sessions (with hours) of the manager's direct reports.
// Pass employeeId to narrow to one report.
export function listTeamSessions(
  orgId,
  managerId,
  { employeeId = null, from = null, to = null, limit = 100 } = {},
  db = pool
) {
  return many(
    `SELECT h.work_session_id AS id, h.employee_id, e.full_name, e.employee_code,
            h.started_at, h.ended_at, h.is_open, h.break_hours, h.worked_hours
       FROM work_session_hours h
       JOIN employees e
         ON e.id = h.employee_id
        AND e.organization_id = h.organization_id
      WHERE h.organization_id = $1
        AND e.manager_id = $2
        AND ($3::int IS NULL OR h.employee_id = $3)
        AND ($4::timestamptz IS NULL OR h.started_at >= $4)
        AND ($5::timestamptz IS NULL OR h.started_at < $5)
      ORDER BY h.started_at DESC
      LIMIT $6`,
    [orgId, managerId, employeeId, from, to, Math.min(limit, 500)],
    db
  );
}

// Leave requests of direct reports in ANY status.
// from/to keep requests that overlap that date range (useful as a team leave calendar).
export function listTeamLeaveRequests(
  orgId,
  managerId,
  { status = null, employeeId = null, from = null, to = null, activeToday = false } = {},
  db = pool
) {
  return many(
    `SELECT r.*, lt.name AS leave_type, e.full_name AS employee_name
       FROM leave_requests r
       JOIN employees e
         ON e.id = r.employee_id
        AND e.organization_id = r.organization_id
       JOIN leave_types lt
         ON lt.id = r.leave_type_id
        AND lt.organization_id = r.organization_id
      WHERE r.organization_id = $1
        AND e.manager_id = $2
        AND ($3::text IS NULL OR r.status = $3)
        AND ($4::int IS NULL OR r.employee_id = $4)
        AND ($5::date IS NULL OR r.end_date >= $5)
        AND ($6::date IS NULL OR r.start_date <= $6)
        AND (
          $7::boolean IS NOT TRUE
          OR (r.start_date <= CURRENT_DATE AND r.end_date >= CURRENT_DATE)
        )
      ORDER BY r.start_date DESC, r.id DESC`,
    [orgId, managerId, status, employeeId, from, to, activeToday],
    db
  );
}

// Individual task assignments of direct reports (one row per person per task).
export function listTeamTaskAssignments(
  orgId,
  managerId,
  { status = null, employeeId = null, overdue = null } = {},
  db = pool
) {
  return many(
    `SELECT a.id AS assignment_id, a.status, a.assigned_at, a.completed_at,
            t.id AS task_id, t.title, t.description, t.priority, t.due_date,
            (t.due_date IS NOT NULL AND t.due_date < CURRENT_DATE AND a.status <> 'done') AS is_overdue,
            e.id AS employee_id, e.full_name AS employee_name, eu.email AS employee_email,
            c.full_name AS created_by_name
       FROM task_assignments a
       JOIN tasks t
         ON t.id = a.task_id
        AND t.organization_id = a.organization_id
       JOIN employees e
         ON e.id = a.employee_id
        AND e.organization_id = a.organization_id
       LEFT JOIN users eu
         ON eu.id = e.user_id
        AND eu.organization_id = e.organization_id
       JOIN employees c
         ON c.id = t.created_by
        AND c.organization_id = t.organization_id
      WHERE a.organization_id = $1
        AND e.manager_id = $2
        AND t.created_by = $2
        AND ($3::text IS NULL OR a.status = $3)
        AND ($4::int IS NULL OR a.employee_id = $4)
        AND (
          $5::boolean IS NULL
          OR $5 = (
            t.due_date IS NOT NULL
            AND t.due_date < CURRENT_DATE
            AND a.status <> 'done'
          )
        )
      ORDER BY t.due_date NULLS LAST, t.id, e.full_name`,
    [orgId, managerId, status, employeeId, overdue],
    db
  );
}

export function listTeamDailyWorkLogs(orgId, managerId, db = pool) {
  return many(
    `SELECT l.id, l.log_date, l.entries, l.blockers, l.submission_status,
            l.submitted_at, e.id AS employee_id, e.full_name AS employee_name
       FROM employee_daily_work_logs l
       JOIN employees e
         ON e.id = l.employee_id AND e.organization_id = l.organization_id
      WHERE l.organization_id = $1
        AND e.manager_id = $2
        AND l.submission_status = 'submitted'
      ORDER BY l.submitted_at DESC, e.full_name`,
    [orgId, managerId],
    db
  );
}

// Headcount of direct reports by employment status.
export function countTeamByStatus(orgId, managerId, db = pool) {
  return one(
    `SELECT COUNT(*) AS total,
            COUNT(*) FILTER (WHERE status = 'active') AS active,
            COUNT(*) FILTER (WHERE status = 'on_leave') AS on_leave,
            COUNT(*) FILTER (WHERE status = 'inactive') AS inactive
       FROM employees
      WHERE organization_id = $1
        AND manager_id = $2`,
    [orgId, managerId],
    db
  );
}
