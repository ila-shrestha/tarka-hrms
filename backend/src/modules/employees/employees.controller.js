import * as employeeService from './employees.service.js';

const sendError = (res, error) => {
  console.error('Employee API Error:', error);

  return res.status(error.status || 500).json({
    message: error.status ? error.message : 'Internal server error',
  });
};

// Create an account with a role fixed by the backend service.
const createAccount = (serviceMethod, accountLabel) => async (req, res) => {
  const data = req.body ?? {};

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return res.status(400).json({ message: 'Request body must be an object' });
  }

  const { email, password, employeeCode, fullName } = data;

  if (
    typeof email !== 'string' ||
    typeof password !== 'string' ||
    typeof employeeCode !== 'string' ||
    typeof fullName !== 'string'
  ) {
    return res.status(400).json({
      message: 'Email, password, employee code and full name must be strings',
    });
  }

  if (!email.trim() || !employeeCode.trim() || !fullName.trim() || !password.trim()) {
    return res.status(400).json({
      message: 'Required fields cannot be empty',
    });
  }

  const normalizedEmail = email.trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({ message: 'Invalid email address' });
  }

  if (password.length < 8) {
    return res.status(400).json({
      message: 'Password must be at least 8 characters',
    });
  }

  try {    const account = await serviceMethod(req.user.organizationId, {
      ...data,
      email: normalizedEmail,
      employeeCode: employeeCode.trim(),
      fullName: fullName.trim(),
    });

    return res.status(201).json({
      message: `${accountLabel} created successfully`,
      employee: account,
      mustChangePassword: true,
    });
      mustChangePassword: true,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

export const createEmployee = createAccount(employeeService.createEmployee, 'Employee');
export const createManager = createAccount(employeeService.createManager, 'Manager');
export const createHrAdmin = createAccount(employeeService.createHrAdmin, 'HR Admin');

const VALID_EMPLOYEE_STATUSES = ['active', 'on_leave', 'inactive'];

// HR Admin: list employees in their organization.
export const getEmployees = async (req, res) => {
  try {
    const { department, status, search } = req.query;

    if (
      (department !== undefined && (typeof department !== 'string' || !department.trim())) ||
      (search !== undefined && (typeof search !== 'string' || !search.trim()))
    ) {
      return res.status(400).json({
        message: 'Department and search must be non-empty strings',
      });
    }

    if (
      status !== undefined &&
      (typeof status !== 'string' || !VALID_EMPLOYEE_STATUSES.includes(status))
    ) {
      return res.status(400).json({
        message: 'Invalid employee status filter',
      });
    }

    const limit = Number(req.query.limit ?? 50);
    const offset = Number(req.query.offset ?? 0);

    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 200 ||
      !Number.isInteger(offset) ||
      offset < 0
    ) {
      return res.status(400).json({
        message: 'Invalid pagination values',
      });
    }

    const employees = await employeeService.getEmployees(req.user.organizationId, {
      department: department?.trim(),
      status,
      search: search?.trim(),
      limit,
      offset,
    });

    return res.status(200).json({ employees });
  } catch (error) {
    return sendError(res, error);
  }
};

// Get the logged-in employee's own profile.
export const getMyProfile = async (req, res) => {
  try {
    const employee = await employeeService.getMyProfile(req.user.organizationId, req.user.userId);

    if (!employee) {
      return res.status(404).json({
        message: 'Employee profile not found',
      });
    }

    return res.status(200).json({ employee });
  } catch (error) {
    return sendError(res, error);
  }
};

// Get one employee by ID.
export const getEmployee = async (req, res) => {
  const employeeId = Number(req.params.id);

  if (!Number.isInteger(employeeId) || employeeId < 1) {
    return res.status(400).json({
      message: 'Invalid employee ID',
    });
  }

  try {
    const employee = await employeeService.getEmployee(req.user.organizationId, employeeId);

    if (!employee) {
      return res.status(404).json({
        message: 'Employee not found',
      });
    }

    return res.status(200).json({ employee });
  } catch (error) {
    return sendError(res, error);
  }
};

// HR Admin: update employee profile.
export const updateEmployee = async (req, res) => {
  const employeeId = Number(req.params.id);

  if (!Number.isInteger(employeeId) || employeeId < 1) {
    return res.status(400).json({
      message: 'Invalid employee ID',
    });
  }
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return res.status(400).json({
      message: 'Request body must be an object',
    });
  }

  if (Object.keys(req.body).length === 0) {
    return res.status(400).json({
      message: 'At least one field is required to update an employee',
    });
  }
  try {
    const employee = await employeeService.updateEmployee(
      req.user.organizationId,
      employeeId,
      req.body ?? {}
    );

    if (!employee) {
      return res.status(404).json({
        message: 'Employee not found',
      });
    }

    return res.status(200).json({
      message: 'Employee updated successfully',
      employee,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

// HR Admin: deactivate employee account.
export const deactivateEmployee = async (req, res) => {
  const employeeId = Number(req.params.id);

  if (!Number.isInteger(employeeId) || employeeId < 1) {
    return res.status(400).json({
      message: 'Invalid employee ID',
    });
  }

  try {
    const employee = await employeeService.deactivateEmployee(req.user.organizationId, employeeId);

    if (!employee) {
      return res.status(404).json({
        message: 'Employee not found',
      });
    }

    return res.status(200).json({
      message: 'Employee deactivated successfully',
      employee,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

// Manager: view only their direct reports.
export const getMyTeam = async (req, res) => {
  try {
    const employees = await employeeService.getMyTeam(req.user.organizationId, req.user.userId);

    return res.status(200).json({ employees });
  } catch (error) {
    return sendError(res, error);
  }
};

// HR Admin: reset an employee's password.
export const resetEmployeePassword = async (req, res) => {
  const employeeId = Number(req.params.id);

  if (!Number.isInteger(employeeId) || employeeId < 1) {
    return res.status(400).json({
      message: 'Invalid employee ID',
    });
  }

  try {
    const result = await employeeService.resetEmployeePassword(req.user.organizationId, employeeId);

    return res.status(200).json({
      message: 'Employee password reset successfully',
      temporaryPassword: result.temporaryPassword,
      mustChangePassword: true,
    });
  } catch (error) {
    return sendError(res, error);
  }
};
