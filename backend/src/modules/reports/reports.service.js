import * as reportsQueries from './reports.queries.js';
import * as employeeQueries from '../employees/employees.queries.js';

const fail = (status, message) => {
  const error = new Error(message);
  error.status = status;
  throw error;
};

const getReportScope = async (orgId, userId, role) => {
  if (role === 'org_admin' || role === 'hr_admin') {
    return null; // Org Admin and HR Admin can view the whole organization.
  }

  if (role !== 'manager') {
    fail(403, 'You are not allowed to access management reports');
  }

  const manager = await employeeQueries.getEmployeeByUserId(orgId, userId);

  if (!manager) {
    fail(404, 'Manager employee profile not found');
  }

  const directReports = await employeeQueries.listDirectReports(orgId, manager.id);

  return directReports.map((employee) => employee.id);
};

const getScope = (orgId, userId, role) => getReportScope(orgId, userId, role);

export const getHeadcountReport = async (orgId, userId, role) => {
  if (!['org_admin', 'hr_admin'].includes(role)) {
    fail(403, 'Only Org Admins and HR Admins can access organization headcount reports');
  }

  return reportsQueries.headcountByDepartment(orgId);
};

export const getMonthlyHoursReport = async (orgId, userId, role, filters = {}) => {
  const employeeIds = await getScope(orgId, userId, role);

  return reportsQueries.monthlyHours(orgId, {
    month: filters.month,
    employeeIds,
  });
};

export const getLeaveUsageReport = async (orgId, userId, role, filters = {}) => {
  const employeeIds = await getScope(orgId, userId, role);

  return reportsQueries.leaveUsage(orgId, {
    year: filters.year,
    employeeIds,
  });
};

export const getTaskCompletionReport = async (orgId, userId, role) => {
  const employeeIds = await getScope(orgId, userId, role);

  const employees = await reportsQueries.taskCompletionByEmployee(orgId, employeeIds);

  // Org Admin and HR Admin receive the organization-wide completion figure.
  const overall = ['org_admin', 'hr_admin'].includes(role) ? await reportsQueries.taskCompletionOverall(orgId) : null;

  return { employees, overall };
};

export const getPerformanceReport = async (orgId, userId, role) => {
  const employeeIds = await getScope(orgId, userId, role);

  return reportsQueries.performanceSummary(orgId, employeeIds);
};

export const getRatingReport = async (orgId, userId, role, filters = {}) => {
  if (!['org_admin', 'hr_admin'].includes(role)) {
    fail(403, 'Only Org Admins and HR Admins can access organization rating reports');
  }

  return reportsQueries.ratingByDepartment(orgId, {
    cycleId: filters.cycleId,
  });
};
