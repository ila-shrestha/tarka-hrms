// Turn a raw PostgreSQL error into a clean HTTP answer.
// Usage in a controller:
//   catch (error) {
//     const mapped = mapDbError(error);
//     if (mapped) return res.status(mapped.status).json({ message: mapped.message });
//     return res.status(500).json({ message: 'Internal server error' });
//   }

const UNIQUE_MESSAGES = {
  one_open_session_per_employee: 'You already have an open work session',
  one_open_break_per_session: 'A break is already in progress',
  users_email_key: 'This email is already registered',
  organizations_email_key: 'This organization email is already registered',
  employees_organization_id_employee_code_key: 'This employee code is already used in your organization',
  employees_user_id_key: 'This user already has an employee profile',
  task_assignments_task_id_employee_id_key: 'This task is already assigned to this employee',
  leave_types_organization_id_name_key: 'This leave type already exists',
  leave_balances_employee_id_leave_type_id_year_key: 'This leave balance already exists',
  performance_reviews_cycle_id_employee_id_key: 'A review already exists for this employee in this cycle',
  review_cycles_organization_id_name_key: 'A review cycle with this name already exists',
  users_email_lower_key: 'This email is already registered',
};

// Friendly messages for the most common CHECK rules.
const CHECK_MESSAGES = {
  employees_check: 'An employee cannot be their own manager',
  leave_balances_check: 'Not enough leave days remaining',
  leave_requests_check: 'The end date cannot be before the start date',
  leave_requests_check1: 'Nobody can approve or reject their own leave request',
  leave_requests_check2: 'An approved or rejected request needs a reviewer',
  leave_requests_single_year: 'A leave request cannot cross into another year. Send one request for each year',
  performance_reviews_check: 'Nobody can review themselves',
  performance_reviews_check1: 'A submitted review needs a rating',
  performance_reviews_rating_check: 'Rating must be from 1 to 5',
  feedback_check: 'You cannot send feedback to yourself',
  feedback_message_check: 'Feedback message cannot be blank',
};

export function mapDbError(error) {
  switch (error?.code) {
    case '23505':
      return { status: 409, message: UNIQUE_MESSAGES[error.constraint] ?? 'This record already exists' };
    case '23503':
      return { status: 400, message: 'A linked record does not exist or belongs to another organization' };
    case '23514':
      return { status: 400, message: CHECK_MESSAGES[error.constraint] ?? `Invalid value (${error.constraint ?? 'check failed'})` };
    case '23502':
      return { status: 400, message: `Missing required value: ${error.column ?? 'unknown field'}` };
    case '23P01':
      return { status: 409, message: 'These dates overlap with an existing leave request' };
    case 'P0001':
      return { status: 400, message: error.message };
    case '22P02':
    case '22007':
    case '22008':
    case '22003':
      return { status: 400, message: 'A value has the wrong format' };
    default:
      return null;
  }
}
