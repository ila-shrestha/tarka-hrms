import { apiRequest } from '../../lib/api';
import type { AttendanceHistoryRecord, AttendanceService, AttendanceViewState } from './types';

interface BackendAttendanceState {
  state: 'idle' | 'working' | 'on_break';
  sessionId?: number;
  startedAt?: string;
  breakId?: number;
  breakStartedAt?: string;
}

interface BackendHistoryRecord {
  id: number;
  startedAt: string;
  endedAt: string | null;
  isOpen: boolean;
  breakHours: number | string;
  workedHours: number | string;
}

function formatDuration(hours: number | string | null | undefined) {
  if (hours === null || hours === undefined) return null;

  const numericHours = Number(hours);
  if (!Number.isFinite(numericHours)) return null;

  const totalMinutes = Math.round(numericHours * 60);

  if (totalMinutes === 0 && numericHours > 0) {
    return '<1m';
  }

  const wholeHours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return `${wholeHours}h ${minutes}m`;
}
const realAttendanceService: AttendanceService = {
  async getState(): Promise<AttendanceViewState> {
    const result = await apiRequest('/attendance/state');
    const attendance = result.attendance as BackendAttendanceState;

    const status =
      attendance.state === 'working'
        ? 'working'
        : attendance.state === 'on_break'
        ? 'on-break'
        : 'not-checked-in';

    return {
      status,
      checkInAt: attendance.startedAt ?? null,
      checkOutAt: null,
      summary: [],
    };
  },

  async checkIn() {
    await apiRequest('/attendance/start', { method: 'POST' });
  },

  async startBreak() {
    await apiRequest('/attendance/break/start', { method: 'POST' });
  },

  async endBreak() {
    await apiRequest('/attendance/break/end', { method: 'POST' });
  },

  async checkOut() {
    await apiRequest('/attendance/end', { method: 'POST' });
  },

  async getHistory(): Promise<AttendanceHistoryRecord[]> {
    const result = await apiRequest('/attendance/history?limit=31');
    const records = result.history as BackendHistoryRecord[];

    return records.map((record) => ({
      id: String(record.id),
      date: record.startedAt,
      checkInAt: record.startedAt,
      checkOutAt: record.endedAt,
      status: record.isOpen ? 'In progress' : 'Present',
      duration: formatDuration(
        Math.max(
          0,
          (new Date(record.endedAt ?? new Date()).getTime() -
            new Date(record.startedAt).getTime()) /
            3600000 -
            Number(record.breakHours || 0)
        )
      ),
      breaks: [],
    }));
  },
};

export default realAttendanceService;
