import * as reportsService from './reports.service.js';

const handle = (action) => async (req, res) => {
  try {
    const data = await action(req);

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error('Reports API Error:', error);

    return res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Internal server error',
    });
  }
};

// GET /api/reports/headcount
export const getHeadcountReport = handle((req) =>
  reportsService.getHeadcountReport(req.user.organizationId, req.user.userId, req.user.role)
);

// GET /api/reports/attendance
export const getAttendanceSummary = handle((req) =>
  reportsService.getAttendanceSummary(req.user.organizationId, req.user.userId, req.user.role, req.query.date, req.query.timezoneOffset)
);

// GET /api/reports/hours
export const getMonthlyHoursReport = handle((req) =>
  reportsService.getMonthlyHoursReport(
    req.user.organizationId,
    req.user.userId,
    req.user.role,
    req.query
  )
);

// GET /api/reports/leaves
export const getLeaveUsageReport = handle((req) =>
  reportsService.getLeaveUsageReport(
    req.user.organizationId,
    req.user.userId,
    req.user.role,
    req.query
  )
);

// GET /api/reports/tasks
export const getTaskCompletionReport = handle((req) =>
  reportsService.getTaskCompletionReport(req.user.organizationId, req.user.userId, req.user.role)
);

// GET /api/reports/performance
export const getPerformanceReport = handle((req) =>
  reportsService.getPerformanceReport(req.user.organizationId, req.user.userId, req.user.role)
);

// GET /api/reports/ratings
export const getRatingReport = handle((req) =>
  reportsService.getRatingReport(req.user.organizationId, req.user.userId, req.user.role, req.query)
);
