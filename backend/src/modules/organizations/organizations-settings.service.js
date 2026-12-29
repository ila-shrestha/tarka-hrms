import {
  getProductiveTimeSettings as findProductiveTimeSettings,
  updateProductiveTimeSettings as saveProductiveTimeSettings,
} from './organizations-settings.queries.js';

const ALLOWED_FIELDS = new Set([
  'hoursRuleMode',
  'defaultTargetMinutes',
  'weekStartDay',
  'flexibleDayCutoffTime',
  'workdayBoundary',
  'defaultGraceMinutes',
  'timezone',
  'maxSessionMinutes',
  'correctionWindowDays',
  'onDutyPolicy',
]);

const MODES = ['off', 'informational', 'required'];
const ON_DUTY_POLICIES = ['exempt', 'full_target'];

function validationError(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

function validateInteger(value, field, min, max = Number.MAX_SAFE_INTEGER) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw validationError(`${field} must be an integer between ${min} and ${max}`);
  }
}

function normalizeTime(value, field, nullable = false) {
  if (nullable && value === null) {
    return null;
  }

  if (typeof value !== 'string') {
    throw validationError(`${field} must be a time string`);
  }

  const match = value.match(/^(?:([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?)$/);

  if (!match) {
    throw validationError(`${field} must use HH:mm or HH:mm:ss format`);
  }

  return `${match[1]}:${match[2]}:${match[3] ?? '00'}`;
}

function validateFlexibleCutoff(cutoffTime, boundaryTime, targetMinutes) {
  if (cutoffTime === null) return;

  const toMinutes = (time) => {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  };

  const boundary = toMinutes(boundaryTime);
  const cutoff = toMinutes(cutoffTime);

  // A cutoff earlier than the boundary belongs to the next day.
  const elapsedMinutes = cutoff >= boundary ? cutoff - boundary : 24 * 60 - boundary + cutoff;

  if (elapsedMinutes < targetMinutes) {
    throw validationError(
      'Flexible day cutoff must allow at least the default target duration after the workday boundary'
    );
  }
}

function validateTimezone(timezone) {
  if (typeof timezone !== 'string' || !timezone.trim()) {
    throw validationError('timezone must be a valid IANA timezone');
  }

  try {
    new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
    });
  } catch {
    throw validationError('timezone must be a valid IANA timezone');
  }

  return timezone.trim();
}

function validateSettings(settings) {
  if (!MODES.includes(settings.hoursRuleMode)) {
    throw validationError('Invalid hours rule mode');
  }

  validateInteger(settings.defaultTargetMinutes, 'defaultTargetMinutes', 1);
  validateInteger(settings.weekStartDay, 'weekStartDay', 1, 7);
  validateInteger(settings.defaultGraceMinutes, 'defaultGraceMinutes', 0);
  validateInteger(settings.maxSessionMinutes, 'maxSessionMinutes', 1);
  validateInteger(settings.correctionWindowDays, 'correctionWindowDays', 0);

  if (!ON_DUTY_POLICIES.includes(settings.onDutyPolicy)) {
    throw validationError('Invalid on-duty policy');
  }

  settings.timezone = validateTimezone(settings.timezone);

  settings.workdayBoundary = normalizeTime(settings.workdayBoundary, 'workdayBoundary');

  settings.flexibleDayCutoffTime = normalizeTime(
    settings.flexibleDayCutoffTime,
    'flexibleDayCutoffTime',
    true
  );

  if (settings.hoursRuleMode !== 'off' && settings.flexibleDayCutoffTime === null) {
    throw validationError('A flexible day cutoff time is required when hours rule mode is not off');
  }

  validateFlexibleCutoff(
    settings.flexibleDayCutoffTime,
    settings.workdayBoundary,
    settings.defaultTargetMinutes
  );

  return settings;
}

export async function getProductiveTimeSettings(orgId) {
  const settings = await findProductiveTimeSettings(orgId);

  if (!settings) {
    const error = new Error('Organization productive-time settings not found');
    error.status = 404;
    throw error;
  }

  return settings;
}

export async function updateProductiveTimeSettings(orgId, updates) {
  if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
    throw validationError('Request body must be an object');
  }

  const fields = Object.keys(updates);

  if (fields.length === 0) {
    throw validationError('At least one setting must be provided');
  }

  const unknownFields = fields.filter((field) => !ALLOWED_FIELDS.has(field));

  if (unknownFields.length > 0) {
    throw validationError(`Unknown settings: ${unknownFields.join(', ')}`);
  }

  const current = await findProductiveTimeSettings(orgId);

  if (!current) {
    const error = new Error('Organization productive-time settings not found');
    error.status = 404;
    throw error;
  }

  const merged = {
    hoursRuleMode: current.hoursRuleMode,
    defaultTargetMinutes: current.defaultTargetMinutes,
    weekStartDay: current.weekStartDay,
    flexibleDayCutoffTime: current.flexibleDayCutoffTime,
    workdayBoundary: current.workdayBoundary,
    defaultGraceMinutes: current.defaultGraceMinutes,
    timezone: current.timezone,
    maxSessionMinutes: current.maxSessionMinutes,
    correctionWindowDays: current.correctionWindowDays,
    onDutyPolicy: current.onDutyPolicy,
    ...updates,
  };

  const validated = validateSettings(merged);

  const updated = await saveProductiveTimeSettings(orgId, validated);

  if (!updated) {
    const error = new Error('Organization productive-time settings not found');
    error.status = 404;
    throw error;
  }

  return updated;
}
