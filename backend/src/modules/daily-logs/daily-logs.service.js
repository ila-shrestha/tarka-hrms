import { withTransaction } from '../../utils/transaction.js';
import * as employeeQueries from '../employees/employees.queries.js';
import * as notificationQueries from '../notifications/notifications.queries.js';
import * as dailyLogQueries from './daily-logs.queries.js';

const fail = (status, message) => { throw { status, message }; };
const TASK_STATUSES = ['not-started', 'in-progress', 'completed', 'blocked'];

export async function submitDailyLog(orgId, userId, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail(400, 'Request body must be an object');
  const { date, entries, blockers = '' } = input;
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`)) || new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date) fail(400, 'date must be a valid date in YYYY-MM-DD format');
  if (!Array.isArray(entries) || entries.some(entry => !entry || typeof entry.title !== 'string' || !entry.title.trim() || typeof entry.description !== 'string' || !TASK_STATUSES.includes(entry.taskStatus))) fail(400, 'Each task entry needs a title, description, and valid status');
  if (typeof blockers !== 'string') fail(400, 'blockers must be text');

  const employee = await employeeQueries.getEmployeeByUserId(orgId, userId);
  if (!employee) fail(404, 'Employee profile not found for this account');
  const normalizedEntries = entries.map(({ id, title, description, taskStatus, timeSource, trackedSessionId, manualMinutes }) => ({
    id: typeof id === 'string' ? id : null,
    title: title.trim(), description: description.trim(), taskStatus,
    timeSource: timeSource === 'manual' ? 'manual' : 'f01',
    trackedSessionId: typeof trackedSessionId === 'string' ? trackedSessionId : null,
    manualMinutes: Number.isFinite(Number(manualMinutes)) ? Number(manualMinutes) : 0,
  }));

  return withTransaction(async client => {
    const saved = await dailyLogQueries.upsertSubmittedDailyLog(orgId, employee.id, {
      date, entries: normalizedEntries, blockers: blockers.trim(),
    }, client);
    if (blockers.trim()) {
      const manager = await dailyLogQueries.getEmployeeManager(orgId, employee.id, client);
      if (manager?.managerUserId) {
        const existing = await dailyLogQueries.hasBlockerNotification(orgId, manager.managerUserId, saved.id, client);
        if (!existing) {
          await notificationQueries.createNotification(orgId, manager.managerUserId, {
            type: 'daily_log_blocker',
            title: `Challenges or blockers from ${employee.fullName}`,
            message: `${employee.fullName} submitted challenges/blockers for ${date}: ${blockers.trim()}`,
            relatedType: 'daily_work_log',
            relatedId: saved.id,
          }, client);
        }
      }
    }
    return saved;
  });
}
