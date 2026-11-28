export type AttendanceStatus =
  | "not-checked-in"
  | "working"
  | "on-break"
  | "checked-out";

export interface AttendanceSummaryItem {
  label: string;
  value: string;
}

export interface AttendanceViewState {
  status: AttendanceStatus;
  checkInAt: string | null;
  checkOutAt: string | null;
  summary: AttendanceSummaryItem[];
}

export interface AttendanceBreakRecord {
  startedAt: string;
  endedAt: string | null;
}

export interface AttendanceHistoryRecord {
  id: string;
  date: string;
  checkInAt: string | null;
  checkOutAt: string | null;
  status: string;
  duration: string | null;
  breaks: AttendanceBreakRecord[];
}

export interface AttendanceService {
  getState: () => Promise<AttendanceViewState>;
  checkIn: () => Promise<void>;
  startBreak: () => Promise<void>;
  endBreak: () => Promise<void>;
  checkOut: () => Promise<void>;
  getHistory: () => Promise<AttendanceHistoryRecord[]>;
}
