import * as taskQueries from './tasks.queries.js';
import * as employeeQueries from '../employees/employees.queries.js';
import { withTransaction } from '../../utils/transaction.js';
import { mapDbError } from '../../utils/dbErrors.js';
import * as notificationQueries from '../notifications/notifications.queries.js';

const fail = (status, message) => {
  throw { status, message };
};

const handleError = (error) => {
  const mapped = mapDbError(error);
  if (mapped) throw mapped;
  throw error;
};

const run = async (action) => {
  try {
    return await action();
  } catch (error) {
    handleError(error);
  }
};

const getEmployee = async (orgId, userId, db) => {
  const employee = await employeeQueries.getEmployeeByUserId(orgId, userId, db);

  if (!employee) {
    fail(404, 'Employee profile not found for this account');
  }

  return employee;
};

const validateTaskFields = ({ title, priority, dueDate, projectName, description, guidelines }) => {
  if (title !== undefined && (typeof title !== 'string' || !title.trim())) {
    fail(400, 'Task title is required');
  }

  if (title !== undefined && title.trim().length > 200) {
    fail(400, 'Task title cannot exceed 200 characters');
  }

  if (projectName !== undefined && projectName !== null && (typeof projectName !== 'string' || projectName.trim().length > 150)) fail(400, 'Project name must be 150 characters or fewer');
  for (const [field, value] of [['description', description], ['guidelines', guidelines]]) {
    if (value !== undefined && value !== null && typeof value !== 'string') fail(400, `${field} must be text`);
  }

  if (priority !== undefined && !['low', 'medium', 'high'].includes(priority)) {
    fail(400, 'Priority must be low, medium, or high');
  }

  if (dueDate !== undefined && dueDate !== null) {
    if (
      typeof dueDate !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(dueDate) ||
      Number.isNaN(Date.parse(`${dueDate}T00:00:00Z`)) ||
      new Date(`${dueDate}T00:00:00Z`).toISOString().slice(0, 10) !== dueDate
    ) {
      fail(400, 'Due date must be a valid date in YYYY-MM-DD format');
    }
  }
};

const validateEmployeeIds = (employeeIds) => {
  if (!Array.isArray(employeeIds)) {
    fail(400, 'employeeIds must be an array');
  }

  if (employeeIds.some((id) => !Number.isInteger(Number(id)) || Number(id) <= 0)) {
    fail(400, 'Every employee ID must be a positive integer');
  }

  const ids = employeeIds.map(Number);

  if (new Set(ids).size !== ids.length) {
    fail(400, 'Duplicate employee IDs are not allowed');
  }

  return ids;
};

const validateAssignees = async (orgId, employeeIds, creator, db) => {
  if (employeeIds.length === 0) return [];

  const employees = await taskQueries.getActiveEmployeesByIds(orgId, employeeIds, db);

  if (employees.length !== employeeIds.length) {
    fail(400, 'One or more employees do not exist or are inactive');
  }

  for (const employee of employees) {
    if (
      creator.role === 'manager' &&
      employee.id !== creator.id &&
      employee.managerId !== creator.id
    ) {
      fail(403, 'Managers can only assign tasks to themselves or their direct reports');
    }
  }

  return employees;
};

const getManageableTask = async (orgId, taskId, employee, role) => {
  const task = await taskQueries.getTaskById(orgId, taskId);

  if (!task) {
    fail(404, 'Task not found');
  }

  if (role === 'manager' && task.createdBy !== employee.id) {
    fail(403, 'You can only manage tasks that you created');
  }

  return task;
};

// Create a task and its initial assignments in one transaction.
export const createTask = (orgId, userId, role, data) =>
  run(async () => {
    validateTaskFields(data);

    if (!data.title?.trim()) {
      fail(400, 'Task title is required');
    }

    const accountIds = data.employeeUserIds === undefined ? null : validateEmployeeIds(data.employeeUserIds);
    const requestedEmployeeIds = accountIds === null ? validateEmployeeIds(data.employeeIds ?? []) : null;

    return withTransaction(async (client) => {
      const creator = await getEmployee(orgId, userId, client);

      const accountEmployees = accountIds === null ? null : await taskQueries.getActiveEmployeesByUserIds(orgId, accountIds, client);
      if (accountIds && accountEmployees.length !== accountIds.length) {
        fail(400, 'One or more selected login accounts are not active employees in this organization');
      }
      const employeeIds = accountEmployees ? accountEmployees.map(employee => employee.id) : requestedEmployeeIds;
      const assignees = await validateAssignees(orgId, employeeIds, { ...creator, role }, client);
      const task = await taskQueries.createTask(
        orgId,
        {
          title: data.title.trim(),
          description: data.projectName !== undefined || data.guidelines !== undefined
            ? JSON.stringify({
                format: 'manager-task-details-v1',
                projectName: data.projectName?.trim() || null,
                description: data.description?.trim() || null,
                guidelines: data.guidelines?.trim() || null,
              })
            : data.description?.trim() || null,
          priority: data.priority ?? 'medium',
          dueDate: data.dueDate ?? null,
          createdBy: creator.id,
        },
        client
      );

      const assignments = [];

      for (const employeeId of employeeIds) {
        const assignment = await taskQueries.assignTask(
          orgId,
          task.id,
          employeeId,
          creator.id,
          client
        );

        assignments.push(assignment);

        // Notify the employee who was assigned the task.
        const assignee = assignees.find((employee) => employee.id === employeeId);

        if (assignee?.userId) {
          await notificationQueries.createNotification(
            orgId,
            assignee.userId,
            {
              type: 'task_assigned',
              title: 'New task assigned',
              message: `You have been assigned a new task: ${task.title}`,
              relatedType: 'task',
              relatedId: task.id,
            },
            client
          );
        }
      }

      return { ...task, assignments };
    });
  });

// View tasks assigned to the logged-in employee.
export const getMyTasks = (orgId, userId, filters = {}) =>
  run(async () => {
    const employee = await getEmployee(orgId, userId);

    if (filters.status && !['todo', 'in_progress', 'done'].includes(filters.status)) {
      fail(400, 'Invalid task status');
    }

    return taskQueries.listTasksForEmployee(orgId, employee.id, filters);
  });

// HR Admin sees organization-wide progress.
// Managers see progress for tasks assigned to their direct reports.
export const getTaskProgress = (orgId, userId, role) =>
  run(async () => {
    if (role === 'org_admin' || role === 'hr_admin') {
      return taskQueries.listTaskProgress(orgId);
    }

    const manager = await getEmployee(orgId, userId);

    return taskQueries.listTeamTaskProgress(orgId, manager.id);
  });

// View assignees for a task.
export const getTaskAssignees = (orgId, taskId, userId, role) =>
  run(async () => {
    const employee = await getEmployee(orgId, userId);

    await getManageableTask(orgId, taskId, employee, role);

    return taskQueries.getTaskAssignees(orgId, taskId);
  });

// Edit task details.
export const editTask = (orgId, taskId, userId, role, changes) =>
  run(async () => {
    validateTaskFields(changes);

    const allowedChanges = {};

    for (const key of ['title', 'description', 'priority', 'dueDate']) {
      if (Object.hasOwn(changes, key)) {
        allowedChanges[key] = changes[key];
      }
    }

    if (Object.hasOwn(allowedChanges, 'title')) {
      allowedChanges.title = allowedChanges.title.trim();
    }

    if (Object.hasOwn(allowedChanges, 'description') && allowedChanges.description !== null) {
      allowedChanges.description = allowedChanges.description.trim();
    }

    const employee = await getEmployee(orgId, userId);
    await getManageableTask(orgId, taskId, employee, role);

    return taskQueries.updateTaskDetails(orgId, taskId, allowedChanges);
  });

// Add more employees to an existing task.
export const addTaskAssignments = (orgId, taskId, userId, role, employeeIds) =>
  run(async () => {
    const ids = validateEmployeeIds(employeeIds);

    if (ids.length === 0) {
      fail(400, 'At least one employee must be selected');
    }

    return withTransaction(async (client) => {
      const creator = await getEmployee(orgId, userId, client);

      await getManageableTask(orgId, taskId, creator, role);

      const assignees = await validateAssignees(orgId, ids, { ...creator, role }, client);
      const assignments = [];

      for (const employeeId of ids) {
        const assignment = await taskQueries.assignTask(
          orgId,
          taskId,
          employeeId,
          creator.id,
          client
        );

        assignments.push(assignment);

        const assignee = assignees.find((employee) => employee.id === employeeId);
        const task = await taskQueries.getTaskById(orgId, taskId, client);

        if (assignee?.userId) {
          await notificationQueries.createNotification(
            orgId,
            assignee.userId,
            {
              type: 'task_assigned',
              title: 'New task assigned',
              message: `You have been assigned a new task: ${task.title}`,
              relatedType: 'task',
              relatedId: taskId,
            },
            client
          );
        }
      }

      return assignments;
    });
  });

// Employees can update only their own assignment status.
export const updateMyTaskStatus = (orgId, userId, assignmentId, status) =>
  run(async () => {
    if (!['todo', 'in_progress', 'done'].includes(status)) {
      fail(400, 'Status must be todo, in_progress, or done');
    }

    const employee = await getEmployee(orgId, userId);

    const assignment = await taskQueries.updateAssignmentStatus(
      orgId,
      assignmentId,
      status,
      employee.id
    );

    if (!assignment) {
      fail(404, 'Task assignment not found');
    }

    return assignment;
  });

// View assignment status history.
export const getAssignmentStatusHistory = (orgId, assignmentId, userId, role) =>
  run(async () => {
    const employee = await getEmployee(orgId, userId);
    const assignment = await taskQueries.getAssignmentById(orgId, assignmentId);

    if (!assignment) {
      fail(404, 'Task assignment not found');
    }

    if (role === 'employee' && assignment.employeeId !== employee.id) {
      fail(403, 'You can only view your own task history');
    }

    if (role === 'manager' && assignment.assigneeManagerId !== employee.id) {
      fail(403, 'You cannot view this task history');
    }

    if (!['org_admin', 'hr_admin', 'manager', 'employee'].includes(role)) {
      fail(403, 'You are not authorized to view this task history');
    }

    return taskQueries.getAssignmentHistory(orgId, assignmentId);
  });

export const deleteTask = (orgId, taskId, userId, role) =>
  run(async () => {
    const creator = await getEmployee(orgId, userId);
    await getManageableTask(orgId, taskId, creator, role);
    return withTransaction(async (client) => {
      const deleted = await taskQueries.deleteTask(orgId, taskId, client);
      if (!deleted) fail(404, 'Task not found');
      return deleted;
    });
  });
