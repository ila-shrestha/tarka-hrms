import * as leaveQueries from './leave.queries.js';
import * as employeeQueries from '../employees/employees.queries.js';
import { mapDbError } from '../../utils/dbErrors.js';
import * as notificationQueries from '../notifications/notifications.queries.js';
import { withTransaction } from '../../utils/transaction.js';

const getEmployee = async (organizationId, userId) => {
  const employee = await employeeQueries.getEmployeeByUserId(organizationId, userId);

  if (!employee) {
    throw { status: 404, message: 'Employee profile not found' };
  }

  return employee;
};

const handleError = (error) => {
  const mapped = mapDbError(error);
  throw mapped || error;
};

const run = async (action) => {
  try {
    return await action();
  } catch (error) {
    handleError(error);
  }
};

const validateRequestId = (id) => {
  const parsed = Number(id);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw { status: 400, message: 'Invalid leave request ID' };
  }

  return parsed;
};

// List organization leave types.
export const getLeaveTypes = (organizationId) =>
  run(() => leaveQueries.listLeaveTypes(organizationId));

// HR Admin creates a leave type.
export const addLeaveType = (organizationId, data) =>
  run(async () => {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw { status: 400, message: 'Invalid leave type data' };
    }

    if (typeof data.name !== 'string' || !data.name.trim()) {
      throw { status: 400, message: 'Leave type name is required' };
    }

    const name = data.name.trim();
    const daysPerYear = Number(data.daysPerYear);

    if (!Number.isFinite(daysPerYear) || daysPerYear < 0 || daysPerYear > 365) {
      throw {
        status: 400,
        message: 'daysPerYear must be between 0 and 365',
      };
    }

    if (data.isPaid !== undefined && typeof data.isPaid !== 'boolean') {
      throw { status: 400, message: 'isPaid must be a boolean' };
    }

    return leaveQueries.createLeaveType(organizationId, {
      name,
      daysPerYear,
      isPaid: data.isPaid === undefined ? true : data.isPaid,
    });
  });

// View the logged-in user's leave balance.
export const getMyLeaveBalance = (organizationId, userId, requestedYear) =>
  run(async () => {
    const employee = await getEmployee(organizationId, userId);

    const year = requestedYear === undefined ? new Date().getFullYear() : Number(requestedYear);

    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      throw { status: 400, message: 'Invalid leave balance year' };
    }

    return leaveQueries.ensureLeaveBalances(organizationId, employee.id, year);
  });

// Employee submits a leave request with explicit daily allocations.
export const submitLeaveRequest = (organizationId, userId, data) =>
  run(async () => {
    const employee = await getEmployee(organizationId, userId);

    const leaveTypeId = Number(data.leaveTypeId);
    const days = Number(data.days);
    const startDate = data.startDate;
    const endDate = data.endDate;
    const dailyAllocations = data.dailyAllocations;
    const reason = data.reason == null ? null : String(data.reason).trim();

    if (!Number.isInteger(leaveTypeId) || leaveTypeId <= 0) {
      throw { status: 400, message: 'A valid leaveTypeId is required' };
    }

    const isValidDate = (value) => {
      if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
      }

      const date = new Date(`${value}T00:00:00.000Z`);

      return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
    };

    if (!isValidDate(startDate)) {
      throw { status: 400, message: 'startDate must use a valid YYYY-MM-DD date' };
    }

    if (!isValidDate(endDate)) {
      throw { status: 400, message: 'endDate must use a valid YYYY-MM-DD date' };
    }

    if (endDate < startDate) {
      throw { status: 400, message: 'endDate cannot be before startDate' };
    }

    if (startDate.slice(0, 4) !== endDate.slice(0, 4)) {
      throw {
        status: 400,
        message: 'Leave requests cannot cross into another year',
      };
    }

    if (!Number.isFinite(days) || days <= 0 || days > 366) {
      throw {
        status: 400,
        message: 'days must be greater than 0 and at most 366',
      };
    }

    if (!Array.isArray(dailyAllocations) || dailyAllocations.length === 0) {
      throw {
        status: 400,
        message: 'dailyAllocations must contain at least one date allocation',
      };
    }

    const seenDates = new Set();
    let allocatedHalfDays = 0;

    for (const allocation of dailyAllocations) {
      if (!allocation || !isValidDate(allocation.date)) {
        throw {
          status: 400,
          message: 'Every allocation must contain a valid YYYY-MM-DD date',
        };
      }

      if (allocation.date < startDate || allocation.date > endDate) {
        throw {
          status: 400,
          message: 'Allocation dates must be within the leave request date range',
        };
      }

      if (seenDates.has(allocation.date)) {
        throw {
          status: 400,
          message: 'Duplicate allocation dates are not allowed',
        };
      }

      seenDates.add(allocation.date);

      const allocationDays = Number(allocation.days);

      if (![0.5, 1].includes(allocationDays)) {
        throw {
          status: 400,
          message: 'Each daily allocation must be either 0.5 or 1 day',
        };
      }

      allocatedHalfDays += allocationDays * 2;
    }

    if (allocatedHalfDays !== days * 2) {
      throw {
        status: 400,
        message: 'The daily allocation total must equal the requested leave days',
      };
    }

    const year = Number(startDate.slice(0, 4));

    return withTransaction(async (client) => {
      const balances = await leaveQueries.ensureLeaveBalances(
        organizationId,
        employee.id,
        year,
        client
      );

      const balance = balances.find((item) => item.leaveTypeId === leaveTypeId);

      if (!balance) {
        throw { status: 404, message: 'Leave type or balance not found' };
      }

      if (Number(balance.remainingDays) < days) {
        throw {
          status: 400,
          message: 'Insufficient remaining leave balance',
        };
      }

      const request = await leaveQueries.createLeaveRequest(
        organizationId,
        {
          employeeId: employee.id,
          leaveTypeId,
          startDate,
          endDate,
          days,
          reason: reason || null,
        },
        client
      );

      await leaveQueries.createLeaveDayAllocations(
        organizationId,
        employee.id,
        request.id,
        dailyAllocations,
        client
      );

      return request;
    });
  });

// Employee views their own requests.
export const getMyLeaveRequests = (organizationId, userId, status) =>
  run(async () => {
    const employee = await getEmployee(organizationId, userId);

    const allowedStatuses = ['pending', 'approved', 'rejected', 'cancelled'];

    if (status && !allowedStatuses.includes(status)) {
      throw { status: 400, message: 'Invalid leave request status' };
    }

    return leaveQueries.listLeaveRequestsForEmployee(organizationId, employee.id, { status });
  });

// Employee cancels their own pending or approved request.
export const cancelMyLeaveRequest = (organizationId, userId, requestId) =>
  run(async () => {
    const employee = await getEmployee(organizationId, userId);
    const id = validateRequestId(requestId);

    const result = await leaveQueries.cancelLeaveRequest(organizationId, id, employee.id);

    if (!result) {
      throw {
        status: 409,
        message: 'Request not found or cannot be cancelled',
      };
    }

    return result;
  });

// CEO sees Manager and HR Admin requests.
// Managers see only direct-report Employee requests.
export const getPendingLeaveRequests = (organizationId, userId, role) =>
  run(async () => {
    if (!['org_admin', 'manager'].includes(role)) {
      throw {
        status: 403,
        message: 'You are not allowed to view pending leave requests',
      };
    }

    if (role === 'org_admin') {
      return leaveQueries.listPendingLeaveRequests(organizationId, {
        reviewerRole: role,
      });
    }

    const manager = await getEmployee(organizationId, userId);

    return leaveQueries.listPendingLeaveRequests(organizationId, {
      managerId: manager.id,
      reviewerRole: role,
    });
  });

// CEO approves Manager and HR Admin requests.
// Managers approve only their direct-report Employee requests.
export const reviewLeaveRequest = (organizationId, userId, role, requestId, { decision, note }) =>
  run(async () => {
    if (!['org_admin', 'manager'].includes(role)) {
      throw {
        status: 403,
        message: 'You are not allowed to review leave requests',
      };
    }

    const reviewer = await getEmployee(organizationId, userId);
    const id = validateRequestId(requestId);

    if (!['approved', 'rejected'].includes(decision)) {
      throw {
        status: 400,
        message: "decision must be 'approved' or 'rejected'",
      };
    }

    const request = await leaveQueries.getLeaveRequestById(organizationId, id);

    if (!request) {
      throw { status: 404, message: 'Leave request not found' };
    }

    if (request.status !== 'pending') {
      throw {
        status: 409,
        message: 'This request has already been reviewed',
      };
    }

    // CEO can review only Manager and HR Admin requests.
    if (role === 'org_admin' && !['manager', 'hr_admin'].includes(request.employeeRole)) {
      throw {
        status: 403,
        message: 'You can only review leave requests from Managers and HR Admins',
      };
    }

    // Managers can review only their own direct-report Employees.
    if (
      role === 'manager' &&
      (request.employeeRole !== 'employee' || request.employeeManagerId !== reviewer.id)
    ) {
      throw {
        status: 403,
        message: 'You can only review leave requests from your direct-report employees',
      };
    }

    return withTransaction(async (client) => {
      if (decision === 'approved') {
        const year = Number(String(request.startDate).slice(0, 4));

        await leaveQueries.ensureLeaveBalances(organizationId, request.employeeId, year, client);

        const balance = await leaveQueries.getLeaveBalanceForUpdate(
          organizationId,
          request.employeeId,
          request.leaveTypeId,
          year,
          client
        );

        if (!balance || Number(balance.remainingDays) < Number(request.days)) {
          throw {
            status: 400,
            message: 'Employee does not have enough remaining leave balance',
          };
        }
      }

      const result = await leaveQueries.reviewLeaveRequest(
        organizationId,
        id,
        reviewer.id,
        decision,
        note == null ? null : String(note).trim(),
        client
      );

      if (!result) {
        throw {
          status: 409,
          message: 'This request is no longer pending',
        };
      }

      if (request.employeeUserId) {
        await notificationQueries.createNotification(
          organizationId,
          request.employeeUserId,
          {
            type: decision === 'approved' ? 'leave_approved' : 'leave_rejected',
            title: decision === 'approved' ? 'Leave request approved' : 'Leave request rejected',
            message:
              decision === 'approved'
                ? 'Your leave request has been approved.'
                : 'Your leave request has been rejected.',
            relatedType: 'leave_request',
            relatedId: id,
          },
          client
        );
      }

      return result;
    });
  });

// HR Admin views all leave requests in their organization.
export const getOrganizationLeaveRequests = (organizationId, filters = {}) =>
  run(async () => {
    const { status, employeeId } = filters;

    const allowedStatuses = ['pending', 'approved', 'rejected', 'cancelled'];

    if (status && !allowedStatuses.includes(status)) {
      throw { status: 400, message: 'Invalid leave request status' };
    }

    let parsedEmployeeId = null;

    if (employeeId !== undefined && employeeId !== '') {
      parsedEmployeeId = Number(employeeId);

      if (!Number.isInteger(parsedEmployeeId) || parsedEmployeeId <= 0) {
        throw { status: 400, message: 'Invalid employee ID' };
      }
    }

    return leaveQueries.listOrganizationLeaveRequests(organizationId, {
      status,
      employeeId: parsedEmployeeId,
    });
  });

// HR Admin views all employees' leave balances.
export const getOrganizationLeaveBalances = (organizationId, requestedYear) =>
  run(async () => {
    const year =
      requestedYear === undefined || requestedYear === ''
        ? new Date().getFullYear()
        : Number(requestedYear);

    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      throw { status: 400, message: 'Invalid leave balance year' };
    }

    return leaveQueries.ensureOrganizationLeaveBalances(organizationId, year);
  });
