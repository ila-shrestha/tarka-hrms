import * as employeeQueries from './employees.queries.js';
import { mapDbError } from '../../utils/dbErrors.js';

const ALLOWED_CREATE_FIELDS = [
  'email',
  'password',
  'employeeCode',
  'fullName',
  'phone',
  'department',
  'jobTitle',
  'joinDate',
  'status',
  'managerId',
];

const ALLOWED_UPDATE_FIELDS = [
  'fullName',
  'phone',
  'department',
  'jobTitle',
  'joinDate',
  'status',
  'managerId',
];

const handleError = (error) => {
  const mappedError = mapDbError(error);

  if (mappedError) {
    throw mappedError;
  }

  throw error;
};

export const createEmployee = async (organizationId, employeeData) => {
  try {
    const unsupportedFields = Object.keys(employeeData).filter(
      (field) => !ALLOWED_CREATE_FIELDS.includes(field)
    );

    if (unsupportedFields.length > 0) {
      throw {
        status: 400,
        message: `Unsupported fields: ${unsupportedFields.join(', ')}`,
      };
    }

    return await employeeQueries.createEmployeeWithUser(organizationId, {
      ...employeeData,
      roleName: 'employee',
    });
  } catch (error) {
    handleError(error);
  }
};

export const getEmployees = async (organizationId, filters = {}) => {
  return employeeQueries.listEmployees(organizationId, filters);
};

export const getEmployee = async (organizationId, employeeId) => {
  return employeeQueries.getEmployeeById(organizationId, employeeId);
};

export const getMyProfile = async (organizationId, userId) => {
  return employeeQueries.getEmployeeByUserId(organizationId, userId);
};

export const updateEmployee = async (organizationId, employeeId, changes) => {
  try {
    const unsupportedFields = Object.keys(changes).filter(
      (field) => !ALLOWED_UPDATE_FIELDS.includes(field)
    );

    if (unsupportedFields.length > 0) {
      throw {
        status: 400,
        message: `Unsupported fields: ${unsupportedFields.join(', ')}`,
      };
    }

    return await employeeQueries.updateEmployee(organizationId, employeeId, changes);
  } catch (error) {
    handleError(error);
  }
};

export const deactivateEmployee = async (organizationId, employeeId) => {
  try {
    return await employeeQueries.deactivateEmployee(organizationId, employeeId);
  } catch (error) {
    handleError(error);
  }
};

export const getMyTeam = async (organizationId, userId) => {
  const manager = await employeeQueries.getEmployeeByUserId(organizationId, userId);

  if (!manager) {
    return [];
  }

  return employeeQueries.listDirectReports(organizationId, manager.id);
};
