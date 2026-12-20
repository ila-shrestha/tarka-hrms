import * as employeeQueries from './employees.queries.js';
import { mapDbError } from '../../utils/dbErrors.js';
import { randomBytes } from 'node:crypto';
import { hashPassword } from '../../utils/password.js';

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

const validateEmployeeChanges = (changes) => {
  for (const [field, value] of Object.entries(changes)) {
    if (field === 'fullName') {
      if (typeof value !== 'string' || !value.trim()) {
        throw {
          status: 400,
          message: 'Full name must be a non-empty string',
        };
      }
    }

    if (['phone', 'department', 'jobTitle'].includes(field)) {
      if (value !== null && typeof value !== 'string') {
        throw {
          status: 400,
          message: `${field} must be a string or null`,
        };
      }
    }

    if (field === 'status') {
      if (!['active', 'on_leave', 'inactive'].includes(value)) {
        throw {
          status: 400,
          message: 'Invalid employee status',
        };
      }
    }

    if (field === 'managerId') {
      if (value !== null && (!Number.isInteger(value) || value < 1)) {
        throw {
          status: 400,
          message: 'Manager ID must be a positive integer or null',
        };
      }
    }

    if (field === 'joinDate') {
      if (value !== null) {
        const validFormat = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
        const date = validFormat ? new Date(`${value}T00:00:00Z`) : null;

        if (!date || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
          throw {
            status: 400,
            message: 'Join date must be a valid YYYY-MM-DD date or null',
          };
        }
      }
    }
  }
};

const handleError = (error) => {
  const mappedError = mapDbError(error);

  if (mappedError) {
    throw mappedError;
  }

  throw error;
};

const createAccount = async (organizationId, employeeData, roleName) => {
  try {
    const unsupp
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

    if (!['employee', 'manager'].includes(roleName)) {
      throw { status: 400, message: 'Unsupported role' };
    }

    return await employeeQueries.createEmployeeWithUser(organizationId, {
      ...employeeData,
      roleName,
    });
  } catch (error) {
    handleError(error);
  }
};

export const createEmployee = (organizationId, employeeData) =>
  createAccount(organizationId, employeeData, 'employee');

export const createManager = (organizationId, employeeData) =>
  createAccount(organizationId, employeeData, 'manager');

export const createHrAdmin = (organizationId, employeeData) =>
  createAccount(organizationId, employeeData, 'hr_admin');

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
    validateEmployeeChanges(changes);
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

export const resetEmployeePassword = async (organizationId, employeeId) => {
  try {
    if (!Number.isInteger(employeeId) || employeeId < 1) {
      throw {
        status: 400,
        message: 'Invalid employee ID',
      };
    }

    const temporaryPassword = randomBytes(12).toString('base64url');
    const passwordHash = await hashPassword(temporaryPassword);

    const updatedUser = await employeeQueries.resetEmployeePassword(
      organizationId,
      employeeId,
      passwordHash
    );

    if (!updatedUser) {
      throw {
        status: 404,
        message: 'Employee account not found',
      };
    }

    return { temporaryPassword };
  } catch (error) {
    handleError(error);
  }
};
