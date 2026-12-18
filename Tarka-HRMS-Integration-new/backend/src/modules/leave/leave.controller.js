import * as leaveService from './leave.service.js';

const handleError = (res, error) => {
  console.error('Leave API Error:', error);

  return res.status(error.status || 500).json({
    message: error.message || 'Internal server error',
  });
};

// GET /api/leave/types
export const getLeaveTypes = async (req, res) => {
  try {
    const types = await leaveService.getLeaveTypes(req.user.organizationId);

    return res.status(200).json({ count: types.length, types });
  } catch (error) {
    return handleError(res, error);
  }
};

// POST /api/leave/types
export const createLeaveType = async (req, res) => {
  try {
    const type = await leaveService.addLeaveType(req.user.organizationId, req.body);

    return res.status(201).json({
      message: 'Leave type created successfully',
      type,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// GET /api/leave/balance/me
export const getMyLeaveBalance = async (req, res) => {
  try {
    const balances = await leaveService.getMyLeaveBalance(
      req.user.organizationId,
      req.user.userId,
      req.query.year
    );

    return res.status(200).json({
      year: req.query.year ? Number(req.query.year) : new Date().getFullYear(),
      count: balances.length,
      balances,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// POST /api/leave/requests
export const submitLeaveRequest = async (req, res) => {
  try {
    const request = await leaveService.submitLeaveRequest(
      req.user.organizationId,
      req.user.userId,
      req.body
    );

    return res.status(201).json({
      message: 'Leave request submitted successfully',
      request,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// GET /api/leave/requests/me
export const getMyLeaveRequests = async (req, res) => {
  try {
    const requests = await leaveService.getMyLeaveRequests(
      req.user.organizationId,
      req.user.userId,
      req.query.status
    );

    return res.status(200).json({
      count: requests.length,
      requests,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// PATCH /api/leave/requests/:id/cancel
export const cancelMyLeaveRequest = async (req, res) => {
  try {
    const request = await leaveService.cancelMyLeaveRequest(
      req.user.organizationId,
      req.user.userId,
      req.params.id
    );

    return res.status(200).json({
      message: 'Leave request cancelled successfully',
      request,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// GET /api/leave/requests/pending
export const getPendingLeaveRequests = async (req, res) => {
  try {
    const requests = await leaveService.getPendingLeaveRequests(
      req.user.organizationId,
      req.user.userId,
      req.user.role
    );

    return res.status(200).json({
      count: requests.length,
      requests,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// PATCH /api/leave/requests/:id/review
export const reviewLeaveRequest = async (req, res) => {
  try {
    const request = await leaveService.reviewLeaveRequest(
      req.user.organizationId,
      req.user.userId,
      req.user.role,
      req.params.id,
      req.body
    );

    return res.status(200).json({
      message: `Leave request ${request.status} successfully`,
      request,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// GET /api/leave/requests
export const getOrganizationLeaveRequests = async (req, res) => {
  try {
    const requests = await leaveService.getOrganizationLeaveRequests(req.user.organizationId, {
      status: req.query.status,
      employeeId: req.query.employeeId,
    });

    return res.status(200).json({
      count: requests.length,
      requests,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// GET /api/leave/balances
export const getOrganizationLeaveBalances = async (req, res) => {
  try {
    const balances = await leaveService.getOrganizationLeaveBalances(
      req.user.organizationId,
      req.query.year
    );

    return res.status(200).json({
      year: req.query.year ? Number(req.query.year) : new Date().getFullYear(),
      count: balances.length,
      balances,
    });
  } catch (error) {
    return handleError(res, error);
  }
};
