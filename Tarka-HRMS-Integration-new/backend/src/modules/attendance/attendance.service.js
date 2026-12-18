import * as attendanceQueries from './attendance.queries.js';
import * as employeeQueries from '../employees/employees.queries.js';
import { mapDbError } from '../../utils/dbErrors.js';

// Find the employee profile belonging to the logged-in user.
const getEmployee = async (organizationId, userId) => {
  const employee = await employeeQueries.getEmployeeByUserId(organizationId, userId);

  if (!employee) {
    throw {
      status: 404,
      message: 'Employee profile not found for this account',
    };
  }

  return employee;
};

// Convert database errors into API-friendly errors.
const handleError = (error) => {
  const mappedError = mapDbError(error);

  if (mappedError) {
    throw mappedError;
  }

  throw error;
};

const runAttendanceAction = async (action) => {
  try {
    return await action();
  } catch (error) {
    handleError(error);
  }
};

// Get the employee's current attendance state.
export const getMyAttendanceState = (organizationId, userId) =>
  runAttendanceAction(async () => {
    const employee = await getEmployee(organizationId, userId);

    return attendanceQueries.getAttendanceState(organizationId, employee.id);
  });

// Start work.
export const startWork = (organizationId, userId) =>
  runAttendanceAction(async () => {
    const employee = await getEmployee(organizationId, userId);

    return attendanceQueries.startSession(organizationId, employee.id);
  });

// Start a break.
export const startWorkBreak = (organizationId, userId) =>
  runAttendanceAction(async () => {
    const employee = await getEmployee(organizationId, userId);

    const result = await attendanceQueries.startBreak(organizationId, employee.id);

    if (!result) {
      throw {
        status: 409,
        message: 'You must start work before taking a break',
      };
    }

    return result;
  });

// End a break and resume work.
export const endWorkBreak = (organizationId, userId) =>
  runAttendanceAction(async () => {
    const employee = await getEmployee(organizationId, userId);

    const result = await attendanceQueries.endBreak(organizationId, employee.id);

    if (!result) {
      throw {
        status: 409,
        message: 'You are not currently on a break',
      };
    }

    return result;
  });

// End work.
export const endWork = (organizationId, userId) =>
  runAttendanceAction(async () => {
    const employee = await getEmployee(organizationId, userId);

    const result = await attendanceQueries.endSession(organizationId, employee.id);

    if (!result) {
      throw {
        status: 409,
        message: 'You do not have an active work session',
      };
    }

    return result;
  });

// View the logged-in employee's attendance history.
export const getMyAttendanceHistory = (organizationId, userId, filters = {}) =>
  runAttendanceAction(async () => {
    const employee = await getEmployee(organizationId, userId);

    return attendanceQueries.listSessions(organizationId, employee.id, filters);
  });
