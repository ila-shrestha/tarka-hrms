import { one } from '../../utils/query.js';

// Get productive-time settings for one organization.
export function getProductiveTimeSettings(orgId, db) {
  return one(
    `SELECT
       organization_id,
       hours_rule_mode,
       default_target_minutes,
       week_start_day,
       flexible_day_cutoff_time,
       workday_boundary,
       default_grace_minutes,
       timezone,
       max_session_minutes,
       correction_window_days,
       on_duty_policy,
       created_at,
       updated_at
     FROM organization_productive_time_settings
     WHERE organization_id = $1`,
    [orgId],
    db
  );
}

// Update productive-time settings for one organization.
export function updateProductiveTimeSettings(orgId, settings, db) {
  const {
    hoursRuleMode,
    defaultTargetMinutes,
    weekStartDay,
    flexibleDayCutoffTime,
    workdayBoundary,
    defaultGraceMinutes,
    timezone,
    maxSessionMinutes,
    correctionWindowDays,
    onDutyPolicy,
  } = settings;

  return one(
    `UPDATE organization_productive_time_settings
     SET
       hours_rule_mode = $2,
       default_target_minutes = $3,
       week_start_day = $4,
       flexible_day_cutoff_time = $5,
       workday_boundary = $6,
       default_grace_minutes = $7,
       timezone = $8,
       max_session_minutes = $9,
       correction_window_days = $10,
       on_duty_policy = $11,
       updated_at = NOW()
     WHERE organization_id = $1
     RETURNING
       organization_id,
       hours_rule_mode,
       default_target_minutes,
       week_start_day,
       flexible_day_cutoff_time,
       workday_boundary,
       default_grace_minutes,
       timezone,
       max_session_minutes,
       correction_window_days,
       on_duty_policy,
       created_at,
       updated_at`,
    [
      orgId,
      hoursRuleMode,
      defaultTargetMinutes,
      weekStartDay,
      flexibleDayCutoffTime,
      workdayBoundary,
      defaultGraceMinutes,
      timezone,
      maxSessionMinutes,
      correctionWindowDays,
      onDutyPolicy,
    ],
    db
  );
}
