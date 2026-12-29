import * as taskService from './tasks.service.js';

const handleError = (res, error) => {
  console.error('Tasks API Error:', error);

  return res.status(error.status || 500).json({
    message: error.message || 'Internal server error',
  });
};

// POST /api/tasks
export const createTask = async (req, res) => {
  try {
    const task = await taskService.createTask(
      req.user.organizationId,
      req.user.userId,
      req.user.role,
      req.body
    );

    return res.status(201).json({
      message: 'Task created successfully',
      task,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// GET /api/tasks/mine
export const getMyTasks = async (req, res) => {
  try {
    const tasks = await taskService.getMyTasks(req.user.organizationId, req.user.userId, {
      status: req.query.status,
    });

    return res.status(200).json({
      count: tasks.length,
      tasks,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// GET /api/tasks/progress
export const getTaskProgress = async (req, res) => {
  try {
    const tasks = await taskService.getTaskProgress(
      req.user.organizationId,
      req.user.userId,
      req.user.role
    );

    return res.status(200).json({
      count: tasks.length,
      tasks,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// GET /api/tasks/:taskId/assignees
export const getTaskAssignees = async (req, res) => {
  try {
    const assignees = await taskService.getTaskAssignees(
      req.user.organizationId,
      Number(req.params.taskId),
      req.user.userId,
      req.user.role
    );

    return res.status(200).json({
      count: assignees.length,
      assignees,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// PATCH /api/tasks/:taskId
export const editTask = async (req, res) => {
  try {
    const task = await taskService.editTask(
      req.user.organizationId,
      Number(req.params.taskId),
      req.user.userId,
      req.user.role,
      req.body
    );

    return res.status(200).json({
      message: 'Task updated successfully',
      task,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// POST /api/tasks/:taskId/assignments
export const addTaskAssignments = async (req, res) => {
  try {
    const assignments = await taskService.addTaskAssignments(
      req.user.organizationId,
      Number(req.params.taskId),
      req.user.userId,
      req.user.role,
      req.body.employeeIds
    );

    return res.status(201).json({
      message: 'Employees assigned successfully',
      assignments,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// PATCH /api/tasks/assignments/:assignmentId/status
export const updateMyTaskStatus = async (req, res) => {
  try {
    const assignment = await taskService.updateMyTaskStatus(
      req.user.organizationId,
      req.user.userId,
      Number(req.params.assignmentId),
      req.body.status
    );

    return res.status(200).json({
      message: 'Task status updated successfully',
      assignment,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// GET /api/tasks/assignments/:assignmentId/history
export const getAssignmentStatusHistory = async (req, res) => {
  try {
    const history = await taskService.getAssignmentStatusHistory(
      req.user.organizationId,
      Number(req.params.assignmentId),
      req.user.userId,
      req.user.role
    );

    return res.status(200).json({
      count: history.length,
      history,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const deleteTask = async (req, res) => {
  try {
    await taskService.deleteTask(req.user.organizationId, Number(req.params.taskId), req.user.userId, req.user.role);
    return res.status(200).json({ message: 'Task deleted successfully' });
  } catch (error) {
    return handleError(res, error);
  }
};
