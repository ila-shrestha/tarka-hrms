import * as attendanceService from './attendance.service.js';

const handleError = (res, error) => {
  console.error('Attendance API Error:', error);

  return res.status(error.status || 500).json({
    message: error.message || 'Internal server error',
  });
};

// GET /api/attendance/state
export const getAttendanceState = async (req, res) => {
  try {
    const state = await attendanceService.getMyAttendanceState(
      req.user.organizationId,
      req.user.userId
    );

    return res.status(200).json({ attendance: state });
  } catch (error) {
    return handleError(res, error);
  }
};

// POST /api/attendance/start
export const startWork = async (req, res) => {
  try {
    const session = await attendanceService.startWork(req.user.organizationId, req.user.userId);

    return res.status(201).json({
      message: 'Work session started successfully',
      session,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// POST /api/attendance/break/start
export const startBreak = async (req, res) => {
  try {
    const breakSession = await attendanceService.startWorkBreak(
      req.user.organizationId,
      req.user.userId
    );

    return res.status(201).json({
      message: 'Break started successfully',
      break: breakSession,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// POST /api/attendance/break/end
export const endBreak = async (req, res) => {
  try {
    const breakSession = await attendanceService.endWorkBreak(
      req.user.organizationId,
      req.user.userId
    );

    return res.status(200).json({
      message: 'Break ended successfully. Work resumed.',
      break: breakSession,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// POST /api/attendance/end
export const endWork = async (req, res) => {
  try {
    const session = await attendanceService.endWork(req.user.organizationId, req.user.userId);

    return res.status(200).json({
      message: 'Work session ended successfully',
      session,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// GET /api/attendance/history
export const getAttendanceHistory = async (req, res) => {
  try {
    const { from, to, limit } = req.query;

    const parsedLimit = limit === undefined ? 31 : Number(limit);

    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 200) {
      return res.status(400).json({
        message: 'limit must be an integer between 1 and 200',
      });
    }

    if (
      (from !== undefined && Number.isNaN(Date.parse(from))) ||
      (to !== undefined && Number.isNaN(Date.parse(to)))
    ) {
      return res.status(400).json({
        message: 'from and to must be valid dates',
      });
    }

    if (from && to && new Date(from) >= new Date(to)) {
      return res.status(400).json({
        message: 'from must be earlier than to',
      });
    }

    const history = await attendanceService.getMyAttendanceHistory(
      req.user.organizationId,
      req.user.userId,
      { from, to, limit: parsedLimit }
    );

    return res.status(200).json({
      count: history.length,
      history,
    });
  } catch (error) {
    return handleError(res, error);
  }
};
