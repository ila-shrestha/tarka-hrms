import * as workdayQueries from './attendance-workdays.queries.js';

// Recalculate one employee workday.
// Must be called inside an existing transaction.
export async function recalculateWorkday(organizationId, workdayId, db) {
  // Lock the workday to prevent concurrent recalculations.
  const workday = await workdayQueries.getWorkdayForUpdate(organizationId, workdayId, db);

  if (!workday) {
    throw {
      status: 404,
      message: 'Employee workday not found',
    };
  }

  const settings = await workdayQueries.getWorkdayOrganizationSettings(organizationId, db);

  if (!settings) {
    throw {
      status: 500,
      message: 'Productive-time settings not found',
    };
  }

  // Calculate completed and live productive minutes.
  const totals = await workdayQueries.calculateWorkdayMinutes(organizationId, workdayId, db);

  const effectiveMinutes = totals.trackedMinutes + totals.liveMinutes + totals.adjustmentMinutes;
  const calculatedAt = new Date(totals.calculatedAt);
  const cutoffAt = workday.cutoffAt ? new Date(workday.cutoffAt) : null;

  const mode = workday.hoursRuleModeSnapshot;
  const targetMinutes = Number(workday.finalTargetMinutes ?? 0);

  const oldStatus = workday.status;

  let newStatus = null;
  let statusReason = null;
  let needsManagerReview = workday.needsManagerReview;

  // Determine the current status.
  if (mode === 'off') {
    newStatus = null;
  } else if (workday.exemptionReason) {
    newStatus = 'exempt';
  } else if (effectiveMinutes >= targetMinutes) {
    newStatus = 'met';
  } else if (!cutoffAt) {
    newStatus = 'incomplete';
    statusReason = 'no_cutoff_configured';
    needsManagerReview = true;
  } else if (calculatedAt >= cutoffAt && !totals.hasOpenSession) {
    newStatus = 'short';
  } else {
    newStatus = 'incomplete';
  }

  // A workday is settled only after cutoff and when no session is open.
  const isSettled = Boolean(cutoffAt) && calculatedAt >= cutoffAt && !totals.hasOpenSession;

  const finalizedAt = workday.finalizedAt ?? (isSettled ? calculatedAt : null);

  // Update the workday's calculated values.
  const updated = await db.query(
    `UPDATE employee_workdays
        SET tracked_minutes = $3,
            adjustment_minutes = $4,
            extra_minutes = GREATEST($5 - final_target_minutes, 0),
            status = $6,
            status_reason = $7,
            needs_manager_review = $8,
            calculated_at = $9,
            finalized_at = $10,
            correction_deadline = CASE
             WHEN $10::timestamptz IS NOT NULL
              AND correction_deadline IS NULL
             THEN $10::timestamptz +
              ($11::int * INTERVAL '1 day')
             ELSE correction_deadline
             END,
            updated_at = NOW()
      WHERE organization_id = $1
        AND id = $2
      RETURNING *`,
    [
      organizationId,
      workdayId,
      totals.trackedMinutes,
      totals.adjustmentMinutes,
      effectiveMinutes,
      newStatus,
      statusReason,
      needsManagerReview,
      calculatedAt,
      finalizedAt,
      settings.correctionWindowDays,
    ]
  );

  const updatedWorkday = updated.rows[0];

  // Record status changes in append-only history.
  if (oldStatus !== newStatus) {
    await db.query(
      `INSERT INTO workday_status_history (
         organization_id,
         workday_id,
         old_status,
         new_status,
         old_values,
         new_values,
         change_type,
         change_reason,
         source_type,
         actor_type,
         actor_user_id
       )
       VALUES (
         $1, $2, $3, $4, $5::jsonb, $6::jsonb,
         'recalculation', $7, 'system', 'system', NULL
       )`,
      [
        organizationId,
        workdayId,
        oldStatus,
        newStatus,
        JSON.stringify({ status: oldStatus }),
        JSON.stringify({ status: newStatus }),
        statusReason ?? 'Productive-time status recalculated',
      ]
    );
  }

  return {
    workdayId: updatedWorkday.id,
    trackedMinutes: totals.trackedMinutes,
    liveMinutes: totals.liveMinutes,
    adjustmentMinutes: totals.adjustmentMinutes,
    effectiveMinutes,
    targetMinutes,
    status: newStatus,
    statusReason,
    needsManagerReview: updatedWorkday.needs_manager_review,
    hasOpenSession: totals.hasOpenSession,
    finalizedAt: updatedWorkday.finalized_at,
    correctionDeadline: updatedWorkday.correction_deadline,
    calculatedAt,
  };
}
