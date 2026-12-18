const ERROR_MAP = {
  23503: {
    status: 400,
    message: 'Related record was not found',
  },
  23514: {
    status: 400,
    message: 'Invalid data provided',
  },
  '23P01': {
    status: 409,
    message: 'This request conflicts with an existing record',
  },
};

export function mapDbError(error) {
  if (!error?.code) return null;

  const constraint = error.constraint || '';
  const message = error.message || '';

  // Duplicate email (case-insensitive, across organizations)
  if (
    error.code === '23505' &&
    ['idx_users_email_lower', 'users_email_key'].includes(constraint)
  ) {
    return { status: 409, message: 'This email is already registered' };
  }

  // Attendance: only one open session per employee
  if (error.code === '23505' && constraint === 'one_open_session_per_employee') {
    return { status: 409, message: 'You already have an open work session' };
  }

  // Attendance: only one open break per session
  if (error.code === '23505' && constraint === 'one_open_break_per_session') {
    return { status: 409, message: 'A break is already in progress' };
  }

  // Task: employee cannot be assigned the same task twice
  if (error.code === '23505' && constraint.includes('task_id_employee_id')) {
    return { status: 409, message: 'This task is already assigned to this employee' };
  }

  // Other unique constraint violations
  if (error.code === '23505') {
    return { status: 409, message: 'This record already exists' };
  }

  // Leave request cannot span calendar years
  if (
    error.code === '23514' &&
    constraint.includes('leave_requests') &&
    constraint.endsWith('_check1')
  ) {
    return {
      status: 400,
      message: 'Leave requests cannot cross into another year',
    };
  }

  // Friendly manager validation message
  if (
    error.code === 'P0001' &&
    message.includes('Assigned manager must have a linked login account')
  ) {
    return {
      status: 400,
      message: 'The manager must have a login with the manager, hr_admin or org_admin role',
    };
  }

  // Preserve other intentional database validation messages
  if (error.code === 'P0001') {
    if (message.includes('Only pending leave requests can be deleted')) {
      return {
        status: 400,
        message: 'Approved or processed leave requests cannot be deleted',
      };
    }

    return { status: 400, message };
  }

  return ERROR_MAP[error.code] ?? null;
}
