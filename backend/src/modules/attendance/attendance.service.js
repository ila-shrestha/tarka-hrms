import * as attendanceQueries from './attendance.queries.js';
import * as employeeQueries from '../employees/employees.queries.js';
import { mapDbError } from '../../utils/dbErrors.js';
import { DateTime } from 'luxon';
import { withTransaction } from '../../utils/transaction.js';
import * as attendanceWorkdayQueries from './attendance-workdays.queries.js';
import { recalculateWorkday } from './attendance-workdays.service.js';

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
// Start work and assign the session to its resolved employee workday.

export const startWork = (organizationId, userId) =>
  runAttendanceAction(async () => {
    const employee = await getEmployee(organizationId, userId);

    return withTransaction(async (client) => {
      const context = await attendanceWorkdayQueries.getSessionStartContext(organizationId, client);

      if (!context) {
        throw {
          status: 500,
          message: 'Unable to load productive-time settings',
        };
      }

      const resolved = await attendanceWorkdayQueries.resolveWorkdayDate(
        organizationId,
        employee.id,
        context,
        client
      );

      let workday = await attendanceWorkdayQueries.getEmployeeWorkday(
        organizationId,
        employee.id,
        resolved.workDate,
        client
      );

      if (!workday) {
        const nextDateTime = DateTime.fromISO(resolved.workDate, {
          zone: context.timezone,
        }).plus({ days: 1 });

        if (!nextDateTime.isValid) {
          throw {
            status: 409,
            message: 'Unable to resolve the next workday date',
          };
        }

        const nextDate = nextDateTime.toISODate();

        const nextShift = await attendanceWorkdayQueries.getEmployeeShiftForDate(
          organizationId,
          employee.id,
          nextDate,
          client
        );

        const nextBoundary = nextShift?.workdayBoundary ?? context.workdayBoundary;

        const cutoffAt = attendanceWorkdayQueries.resolveWorkdayCutoff(
          resolved.workDate,
          resolved.shift,
          resolved.boundary,
          nextBoundary,
          context
        );

        // Snapshot the applicable announcement, calendar, and approved leave.
        const announcement = await attendanceWorkdayQueries.getWorkdayAnnouncement(
          organizationId,
          resolved.workDate,
          client
        );

        const calendar = await attendanceWorkdayQueries.getWorkdayCalendarStatus(
          organizationId,
          resolved.workDate,
          resolved.shift?.shiftId ?? null,
          client
        );

        const leaveAllocation = await attendanceWorkdayQueries.getWorkdayLeaveAllocation(
          organizationId,
          employee.id,
          resolved.workDate,
          client
        );

        let exemptionReason = null;

        if (announcement) {
          exemptionReason = announcement.announcementType;
        } else if (calendar?.isWorkingDay === false) {
          exemptionReason = 'non_working_day';
        } else if (Number(leaveAllocation?.days ?? 0) >= 1) {
          exemptionReason = 'approved_leave';
        }

        const policy = {
          exemptionReason,
          leaveDays: Number(leaveAllocation?.days ?? 0),
        };

        workday = await attendanceWorkdayQueries.createEmployeeWorkday(
          organizationId,
          employee.id,
          resolved.workDate,
          resolved.shift,
          resolved.boundary,
          nextBoundary,
          cutoffAt,
          context,
          policy,
          client
        );

        // Another request may have created the workday first.
        if (!workday) {
          workday = await attendanceWorkdayQueries.getEmployeeWorkday(
            organizationId,
            employee.id,
            resolved.workDate,
            client
          );
        }
      }

      if (!workday?.id) {
        throw {
          status: 500,
          message: 'Unable to create or retrieve the employee workday',
        };
      }

      const session = await attendanceQueries.startSession(
        organizationId,
        employee.id,
        workday.id,
        client
      );

      await recalculateWorkday(organizationId, workday.id, client);

      return session;
    });
  });

// Start a break.
export const startWorkBreak = (organizationId, userId) =>
  runAttendanceAction(async () => {
    const employee = await getEmployee(organizationId, userId);

    return withTransaction(async (client) => {
      const result = await attendanceQueries.startBreak(organizationId, employee.id, client);

      if (!result) {
        throw {
          status: 409,
          message: 'You must start work before taking a break',
        };
      }

      await recalculateWorkday(organizationId, result.workdayId, client);

      return result;
    });
  });

// End a break and resume work.
export const endWorkBreak = (organizationId, userId) =>
  runAttendanceAction(async () => {
    const employee = await getEmployee(organizationId, userId);

    return withTransaction(async (client) => {
      const result = await attendanceQueries.endBreak(organizationId, employee.id, client);

      if (!result) {
        throw {
          status: 409,
          message: 'You are not currently on a break',
        };
      }

      await recalculateWorkday(organizationId, result.workdayId, client);

      return result;
    });
  });

// End work.
export const endWork = (organizationId, userId) =>
  runAttendanceAction(async () => {
    const employee = await getEmployee(organizationId, userId);

    return withTransaction(async (client) => {
      const result = await attendanceQueries.endSession(organizationId, employee.id, client);

      if (!result) {
        throw {
          status: 409,
          message: 'You do not have an active work session',
        };
      }

      await recalculateWorkday(organizationId, result.workdayId, client);

      return result;
    });
  });

// View the logged-in employee's attendance history.
export const getMyAttendanceHistory = (organizationId, userId, filters = {}) =>
  runAttendanceAction(async () => {
    const employee = await getEmployee(organizationId, userId);

    return attendanceQueries.listSessions(organizationId, employee.id, filters);
  });
