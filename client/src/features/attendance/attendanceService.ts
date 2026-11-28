import type { AttendanceService } from "./types";

// These paths are documented by the backend team. Request and response
// contracts are intentionally supplied by the real API adapter when available.
export const attendanceEndpoints = {
  state: "/api/attendance/state",
  checkIn: "/api/attendance/start",
  startBreak: "/api/attendance/break/start",
  endBreak: "/api/attendance/break/end",
  checkOut: "/api/attendance/end",
  history: "/api/attendance/history",
} as const;

export type { AttendanceService };
