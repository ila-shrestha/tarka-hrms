import { one, pool } from '../../utils/query.js';

export function upsertSubmittedDailyLog(orgId, employeeId, { date, entries, blockers }, db = pool) {
  return one(
    `INSERT INTO employee_daily_work_logs
       (organization_id, employee_id, log_date, entries, blockers, submission_status, submitted_at, updated_at)
     VALUES ($1, $2, $3, $4::jsonb, $5, 'submitted', NOW(), NOW())
     ON CONFLICT (organization_id, employee_id, log_date)
     DO UPDATE SET entries = EXCLUDED.entries,
                   blockers = EXCLUDED.blockers,
                   submission_status = 'submitted',
                   submitted_at = NOW(),
                   updated_at = NOW()
     RETURNING id, organization_id, employee_id, log_date, entries, blockers, submission_status, submitted_at`,
    [orgId, employeeId, date, JSON.stringify(entries), blockers],
    db
  );
}

export function getEmployeeManager(orgId, employeeId, db = pool) {
  return one(
    `SELECT m.id AS manager_employee_id, m.full_name AS manager_name, m.user_id AS manager_user_id
       FROM employees e
       JOIN employees m ON m.id = e.manager_id AND m.organization_id = e.organization_id
       JOIN users u ON u.id = m.user_id AND u.organization_id = m.organization_id AND u.is_active = TRUE
       JOIN roles r ON r.id = u.role_id AND r.name = 'manager'
      WHERE e.organization_id = $1 AND e.id = $2`,
    [orgId, employeeId],
    db
  );
}

export function hasBlockerNotification(orgId, managerUserId, dailyLogId, db = pool) {
  return one(
    `SELECT id FROM notifications
      WHERE organization_id = $1 AND user_id = $2
        AND type = 'daily_log_blocker'
        AND related_type = 'daily_work_log' AND related_id = $3
      LIMIT 1`,
    [orgId, managerUserId, dailyLogId],
    db
  );
}
