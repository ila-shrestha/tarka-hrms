import { DateTime } from 'luxon';
import { one, many } from '../../utils/query.js';
import { resolveLocalDateTime, firstOccurrenceAtOrAfter } from './attendance-time.js';

// ---------------------------------------------------------------------
// Organization settings and session context
// ---------------------------------------------------------------------

export async function getSessionStartContext(organizationId, db) {
  return one(
    `SELECT
       hours_rule_mode,
       default_target_minutes,
       week_start_day,
       flexible_day_cutoff_time,
       workday_boundary,
       default_grace_minutes,
       timezone,
       max_session_minutes,
       correction_window_days,
       on_duty_policy
     FROM organization_productive_time_settings
     WHERE organization_id = $1`,
    [organizationId],
    db
  );
}

// ---------------------------------------------------------------------
// Employee shift resolution
// ---------------------------------------------------------------------

export async function getEmployeeShiftForDate(organizationId, employeeId, workDate, db) {
  return one(
    `SELECT
       s.id AS shift_id,
       s.name AS shift_name,
       s.start_time,
       s.end_time,
       s.target_minutes,
       s.is_flexible,
       s.grace_minutes,
       s.workday_boundary,
       s.cutoff_time,
       assignment.id AS shift_assignment_id    
        FROM (
        SELECT 1 AS lookup
     ) base
     LEFT JOIN employee_shift_overrides override
       ON override.organization_id = $1
      AND override.employee_id = $2
      AND override.work_date = $3
     LEFT JOIN employee_shift_assignments assignment
       ON assignment.organization_id = $1
      AND assignment.employee_id = $2
      AND assignment.effective_from <= $3
      AND (
        assignment.effective_to IS NULL
        OR assignment.effective_to >= $3
      )
      AND override.id IS NULL
     LEFT JOIN shifts s
       ON s.organization_id = $1
      AND s.id = COALESCE(override.shift_id, assignment.shift_id)
      AND s.is_active = TRUE
     LIMIT 1`,
    [organizationId, employeeId, workDate],
    db
  );
}

// ---------------------------------------------------------------------
// Workday date resolution
// ---------------------------------------------------------------------

export async function resolveWorkdayDate(organizationId, employeeId, context, db) {
  const now = DateTime.now().setZone(context.timezone);

  if (!now.isValid) {
    throw new Error('Invalid organization timezone');
  }

  const today = now.toISODate();
  const yesterday = now.minus({ days: 1 }).toISODate();

  const todayShift = await getEmployeeShiftForDate(organizationId, employeeId, today, db);

  const todayBoundary = todayShift?.workdayBoundary || context.workdayBoundary;

  const todayStart = resolveLocalDateTime(today, todayBoundary, context.timezone);

  const workDate = todayStart && now.toMillis() < todayStart.toMillis() ? yesterday : today;

  const shift =
    workDate === today
      ? todayShift
      : await getEmployeeShiftForDate(organizationId, employeeId, workDate, db);

  const boundary = shift?.workdayBoundary || context.workdayBoundary;

  const nextDate = DateTime.fromISO(workDate).plus({ days: 1 }).toISODate();

  const nextShift = await getEmployeeShiftForDate(organizationId, employeeId, nextDate, db);

  const nextBoundary = nextShift?.workdayBoundary || context.workdayBoundary;

  return {
    workDate,
    shift,
    boundary,
  };
}

// ---------------------------------------------------------------------
// Cutoff resolution
// ---------------------------------------------------------------------

export function resolveWorkdayCutoff(workDate, shift, boundary, nextBoundary, context) {
  try {
    const timezone = context.timezone;
    const targetMinutes = Number(shift?.targetMinutes ?? context.defaultTargetMinutes);

    if (!timezone || !boundary || !nextBoundary) return null;
    if (!Number.isFinite(targetMinutes) || targetMinutes <= 0) return null;

    const workdayStart = resolveLocalDateTime(workDate, boundary, timezone);

    const nextDate = DateTime.fromISO(workDate, { zone: timezone }).plus({ days: 1 }).toISODate();

    const workdayEnd = resolveLocalDateTime(nextDate, nextBoundary, timezone, workdayStart);

    if (!workdayStart || !workdayEnd) return null;

    let cutoff;

    if (shift && !shift.isFlexible) {
      if (!shift.startTime || !shift.endTime || shift.startTime === shift.endTime) {
        return null;
      }

      const shiftStart = resolveLocalDateTime(workDate, shift.startTime, timezone, workdayStart);

      if (!shiftStart) return null;

      const endDate =
        shift.endTime <= shift.startTime
          ? DateTime.fromISO(workDate, { zone: timezone }).plus({ days: 1 }).toISODate()
          : workDate;

      const shiftEnd = resolveLocalDateTime(endDate, shift.endTime, timezone, shiftStart);

      if (!shiftEnd) return null;

      const graceMinutes = Number(shift.graceMinutes ?? context.defaultGraceMinutes ?? 0);

      if (shift.cutoffTime) {
        cutoff = firstOccurrenceAtOrAfter(shift.cutoffTime, shiftEnd, timezone);
      } else {
        cutoff = shiftEnd.plus({ minutes: graceMinutes });
      }
    } else {
      if (!context.flexibleDayCutoffTime) return null;

      cutoff = firstOccurrenceAtOrAfter(context.flexibleDayCutoffTime, workdayStart, timezone);

      if (!cutoff) return null;

      // Flexible cutoff must fall before the next workday boundary.
      if (cutoff.toMillis() > workdayEnd.toMillis()) return null;

      // Flexible cutoff must allow the full target duration.
      if (cutoff.diff(workdayStart, 'minutes').minutes < targetMinutes) {
        return null;
      }
    }

    if (!cutoff || !cutoff.isValid) return null;
    if (cutoff.toMillis() < workdayStart.toMillis()) return null;

    return cutoff.toJSDate();
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------
// Existing workday lookup
// ---------------------------------------------------------------------

export async function getEmployeeWorkday(organizationId, employeeId, workDate, db) {
  return one(
    `SELECT *
     FROM employee_workdays
     WHERE organization_id = $1
       AND employee_id = $2
       AND work_date = $3`,
    [organizationId, employeeId, workDate],
    db
  );
}

// ---------------------------------------------------------------------
// Workday exemptions and leave
// ---------------------------------------------------------------------

export async function getWorkdayAnnouncement(organizationId, workDate, db) {
  return one(
    `SELECT
       id,
       announcement_type
     FROM office_announcements
     WHERE organization_id = $1
       AND status = 'active'
       AND start_date <= $2
       AND end_date >= $2
     ORDER BY
       CASE announcement_type
         WHEN 'holiday' THEN 1
         WHEN 'office_closure' THEN 2
         WHEN 'company_leave' THEN 3
         ELSE 4
       END
     LIMIT 1`,
    [organizationId, workDate],
    db
  );
}

export async function getWorkdayCalendarStatus(organizationId, workDate, shiftId, db) {
  return one(
    `SELECT
       COALESCE((
         SELECT is_working_day
         FROM organization_working_days
         WHERE organization_id = $1
           AND day_of_week =
             EXTRACT(ISODOW FROM $2::DATE)::SMALLINT
       ), FALSE) AS is_working_day`,
    [organizationId, workDate],
    db
  );
}

export async function getWorkdayLeaveAllocation(organizationId, employeeId, workDate, db) {
  return one(
    `SELECT
       COALESCE(SUM(alloc.days), 0)::NUMERIC AS days
     FROM leave_day_allocations alloc
     INNER JOIN leave_requests lr
       ON lr.id = alloc.leave_request_id
      AND lr.organization_id = alloc.organization_id
     WHERE alloc.organization_id = $1
       AND alloc.employee_id = $2
       AND alloc.leave_date = $3
       AND lr.status = 'approved'`,
    [organizationId, employeeId, workDate],
    db
  );
}

// ---------------------------------------------------------------------
// Create workday
// ---------------------------------------------------------------------

export async function createEmployeeWorkday(
  organizationId,
  employeeId,
  workDate,
  shift,
  boundary,
  nextBoundary,
  cutoffAt,
  context,
  policy,
  db
) {
  const timezone = context.timezone;

  const workdayStart = resolveLocalDateTime(workDate, boundary, timezone);

  const nextDate = DateTime.fromISO(workDate, { zone: timezone }).plus({ days: 1 }).toISODate();

  const workdayEnd = resolveLocalDateTime(nextDate, nextBoundary, timezone, workdayStart);

  if (!workdayStart || !workdayEnd) {
    throw new Error('Unable to resolve workday boundaries');
  }

  const targetMinutes = Number(shift?.targetMinutes ?? context.defaultTargetMinutes);

  const leaveDays = Number(policy?.leaveDays ?? 0);

  const exemptionReason = policy?.exemptionReason ?? null;

  const leaveReductionMinutes =
    exemptionReason || leaveDays >= 1 ? 0 : Math.round(targetMinutes * Math.min(leaveDays, 1));

  const finalTargetMinutes = exemptionReason
    ? 0
    : Math.max(0, targetMinutes - leaveReductionMinutes);

  return one(
    `INSERT INTO employee_workdays (
       organization_id,
       employee_id,
       work_date,
       shift_id,
       shift_assignment_id,
       resolved_workday_boundary,
       workday_start_at,
       workday_end_at,
       cutoff_at,
       target_minutes,
       leave_reduction_minutes,
       final_target_minutes,
       exemption_reason,
       on_duty_policy_snapshot,
       hours_rule_mode_snapshot,
       status,
       needs_manager_review
     )
     VALUES (
       $1, $2, $3, $4, $5, $6,
       $7, $8, $9, $10, $11, $12,
       $13, $14, $15, $16, $17
     )
     ON CONFLICT (organization_id, employee_id, work_date)
     DO NOTHING
     RETURNING *`,
    [
      organizationId,
      employeeId,
      workDate,
      shift?.shiftId ?? null,
      shift?.shiftAssignmentId ?? null,
      boundary,
      workdayStart.toJSDate(),
      workdayEnd.toJSDate(),
      cutoffAt,
      targetMinutes,
      leaveReductionMinutes,
      finalTargetMinutes,
      exemptionReason,
      context.onDutyPolicy,
      context.hoursRuleMode,
      context.hoursRuleMode === 'off' ? null : 'incomplete',
      !cutoffAt && context.hoursRuleMode !== 'off',
    ],
    db
  );
}

// ---------------------------------------------------------------------
// Recalculation support
// ---------------------------------------------------------------------

export async function getWorkdayForUpdate(organizationId, workdayId, db) {
  return one(
    `SELECT
       id,
       organization_id,
       employee_id,
       work_date,
       cutoff_at,
       hours_rule_mode_snapshot,
       final_target_minutes,
       exemption_reason,
       status,
       needs_manager_review,
       finalized_at
     FROM employee_workdays
     WHERE organization_id = $1
       AND id = $2
     FOR UPDATE`,
    [organizationId, workdayId],
    db
  );
}

export async function getWorkdayOrganizationSettings(organizationId, db) {
  return one(
    `SELECT correction_window_days
     FROM organization_productive_time_settings
     WHERE organization_id = $1`,
    [organizationId],
    db
  );
}

export async function calculateWorkdayMinutes(organizationId, workdayId, db) {
  return one(
    `WITH calculation_time AS (
       SELECT NOW() AS calculated_at
     ),
     session_totals AS (
       SELECT
         COALESCE(SUM(
           CASE
             WHEN ws.ended_at IS NOT NULL THEN
               GREATEST(
                 0,
                 EXTRACT(EPOCH FROM (ws.ended_at - ws.started_at))
                 - COALESCE((
                     SELECT SUM(EXTRACT(EPOCH FROM (
                       COALESCE(sb.ended_at, ws.ended_at) - sb.started_at
                     )))
                     FROM session_breaks sb
                     WHERE sb.work_session_id = ws.id
                   ), 0)
               )
             ELSE 0
           END
         ), 0) AS completed_seconds,

         COALESCE(SUM(
           CASE
             WHEN ws.ended_at IS NULL THEN
               GREATEST(
                 0,
                 EXTRACT(EPOCH FROM (ct.calculated_at - ws.started_at))
                 - COALESCE((
                     SELECT SUM(EXTRACT(EPOCH FROM (
                       COALESCE(sb.ended_at, ct.calculated_at) - sb.started_at
                     )))
                     FROM session_breaks sb
                     WHERE sb.work_session_id = ws.id
                   ), 0)
               )
             ELSE 0
           END
         ), 0) AS live_seconds,

         COALESCE(BOOL_OR(ws.ended_at IS NULL), FALSE) AS has_open_session
       FROM work_sessions ws
       CROSS JOIN calculation_time ct
       WHERE ws.organization_id = $1
         AND ws.workday_id = $2
     ),
     adjustment_totals AS (
       SELECT COALESCE(SUM(minutes_delta), 0) AS adjustment_minutes
       FROM time_adjustments
       WHERE organization_id = $1
         AND workday_id = $2
         AND status = 'approved'
     )
     SELECT
       FLOOR(st.completed_seconds / 60)::integer AS tracked_minutes,
       FLOOR(st.live_seconds / 60)::integer AS live_minutes,
       at.adjustment_minutes::integer AS adjustment_minutes,
       st.has_open_session AS has_open_session,
       ct.calculated_at AS calculated_at
     FROM session_totals st
     CROSS JOIN adjustment_totals at
     CROSS JOIN calculation_time ct`,
    [organizationId, workdayId],
    db
  );
}
