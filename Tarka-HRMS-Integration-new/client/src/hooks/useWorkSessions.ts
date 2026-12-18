import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../lib/api';

export interface WorkSession {
  id: string;
  startAt: number;
  endAt: number;
  durationSeconds: number;
}

interface AttendanceRecord {
  id: string;
  startedAt: string;
  endedAt: string | null;
  isOpen: boolean;
  breakHours: number;
  workedHours: number;
}

function toMilliseconds(value: string | null | undefined) {
  return value ? new Date(value).getTime() : null;
}

function getDayStart(date: Date) {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

function getNextDay(date: Date) {
  const result = getDayStart(date);
  result.setDate(result.getDate() + 1);
  return result;
}

function toApiDate(date: Date) {
  return date.toISOString();
}

function isSameDay(timestamp: number, reference: Date) {
  return new Date(timestamp).toDateString() === reference.toDateString();
}

export function useWorkSessions() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [attendance, setAttendance] = useState<any>({ state: 'idle' });
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      setError('');

      const currentDay = getDayStart(new Date());
      const weekStart = new Date(currentDay);
      weekStart.setDate(weekStart.getDate() - 6);

      const tomorrow = getNextDay(new Date());

      const [stateData, historyData] = await Promise.all([
        apiRequest('/attendance/state'),
        apiRequest(
          `/attendance/history?from=${encodeURIComponent(
            toApiDate(weekStart)
          )}&to=${encodeURIComponent(toApiDate(tomorrow))}&limit=200`
        ),
      ]);

      setAttendance(stateData.attendance || { state: 'idle' });
      setRecords(historyData.history || []);
      setNow(Date.now());
      setLoaded(true);
    } catch (err: any) {
      setError(err.message || 'Attendance data could not be loaded.');
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!loaded) return;

    const id = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => window.clearInterval(id);
  }, [loaded]);

  const activeRecord = records.find((record) => record.isOpen);

  const startAt = toMilliseconds(attendance.startedAt);

  const isWorking = attendance.state !== 'idle' && startAt !== null;

  const currentDuration = useMemo(() => {
    if (!isWorking || !activeRecord) return 0;

    // While on a break, use the database's calculated worked time.
    if (attendance.state === 'on_break') {
      return Math.max(0, Math.floor(activeRecord.workedHours * 3600));
    }

    const elapsed = Math.floor((now - startAt) / 1000);
    const breakSeconds = Math.floor((activeRecord.breakHours || 0) * 3600);

    return Math.max(0, elapsed - breakSeconds);
  }, [attendance.state, activeRecord, isWorking, now, startAt]);

  const sessions = useMemo(() => {
    return records
      .filter((record) => {
        return (
          !record.isOpen &&
          record.endedAt &&
          isSameDay(toMilliseconds(record.startedAt) || 0, new Date(now))
        );
      })
      .map((record) => ({
        id: String(record.id),
        startAt: toMilliseconds(record.startedAt) || 0,
        endAt: toMilliseconds(record.endedAt) || 0,
        durationSeconds: Math.max(0, Math.floor(Number(record.workedHours || 0) * 3600)),
      }));
  }, [records, now]);

  const todayTotal = useMemo(() => {
    const completed = sessions.reduce((total, session) => total + session.durationSeconds, 0);

    return completed + (isWorking ? currentDuration : 0);
  }, [sessions, isWorking, currentDuration]);

  const weekly = useMemo(() => {
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(now);
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - (6 - index));

      const start = date.getTime();
      const end = getNextDay(date).getTime();

      const completedSeconds = records
        .filter((record) => {
          const timestamp = toMilliseconds(record.startedAt);
          return timestamp !== null && !record.isOpen && timestamp >= start && timestamp < end;
        })
        .reduce((total, record) => total + Number(record.workedHours || 0) * 3600, 0);

      const activeSeconds =
        isWorking && startAt !== null && startAt >= start && startAt < end ? currentDuration : 0;

      return {
        day: date.toLocaleDateString(undefined, { weekday: 'short' }),
        hours: (completedSeconds + activeSeconds) / 3600,
        today: index === 6,
        actual: true,
      };
    });
  }, [records, now, isWorking, startAt, currentDuration]);

  const startWork = useCallback(async () => {
    try {
      setError('');
      await apiRequest('/attendance/start', { method: 'POST' });
      await load();
    } catch (err: any) {
      setError(err.message || 'Could not start your work session.');
      await load();
    }
  }, [load]);

  const endWork = useCallback(async () => {
    try {
      setError('');

      await apiRequest('/attendance/end', { method: 'POST' });
      await load();

      setNotice(`Work session completed · ${formatDuration(currentDuration)}`);
    } catch (err: any) {
      setError(err.message || 'Could not end your work session.');
      await load();
    }
  }, [load, currentDuration]);

  return {
    loaded,
    error,
    notice,
    dismissNotice: () => setNotice(''),
    isWorking,
    startAt,
    now,
    allSessions: sessions,
    currentDuration,
    todayTotal,
    completedCount: sessions.length,
    sessions,
    weekly,
    startWork,
    endWork,
    retry: load,
  };
}

export function formatDuration(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));

  return [Math.floor(safe / 3600), Math.floor((safe % 3600) / 60), safe % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
}
