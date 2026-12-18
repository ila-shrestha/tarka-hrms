import { apiRequest } from "../../lib/api";
function withQuery(endpoint, filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  });
  const query = params.toString();
  return query ? `${endpoint}?${query}` : endpoint;
}
export const getManagerDashboard = () =>
  apiRequest("/manager/dashboard");
export const getLiveTeamAttendance = (date) =>
  apiRequest(withQuery("/manager/team/attendance/live", { date }));
export const getTeamAttendance = (filters = {}) =>
  apiRequest(withQuery("/manager/team/attendance", filters));
export const getEmployeeAttendance = (employeeId, filters = {}) =>
  apiRequest(
    withQuery(`/manager/team/${encodeURIComponent(employeeId)}/attendance`, filters)
  );
export const getTeamLeave = (filters = {}) =>
  apiRequest(withQuery("/manager/team/leave", filters));
export const getTeamLeaveBalances = (year) =>
  apiRequest(withQuery("/manager/team/leave-balances", { year }));
export const getTeamTasks = (filters = {}) =>
  apiRequest(withQuery("/manager/team/tasks", filters));
export const getTeamMember = (employeeId) =>
  apiRequest(`/manager/team/${encodeURIComponent(employeeId)}`);
export const getMyTeam = () => apiRequest("/employees/team");