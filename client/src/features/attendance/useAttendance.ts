'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import realAttendanceService from './attendanceService';
import type { AttendanceHistoryRecord, AttendanceService, AttendanceViewState } from './types';

interface AttendanceData {
  state: AttendanceViewState | null;
  history: AttendanceHistoryRecord[];
  loading: boolean;
  historyLoading: boolean;
  error: string;
  historyError: string;
  busy: boolean;
  notice: string;
  runAction: (action: 'checkIn' | 'startBreak' | 'endBreak' | 'checkOut') => Promise<void>;
  retry: () => Promise<void>;
  dismissMessages: () => void;
}

export function useAttendance(service: AttendanceService = realAttendanceService): AttendanceData {
  const [state, setState] = useState<AttendanceViewState | null>(null);
  const [history, setHistory] = useState<AttendanceHistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [error, setError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const inFlight = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    setHistoryLoading(true);
    setError('');
    setHistoryError('');
    const [stateResult, historyResult] = await Promise.allSettled([
      service.getState(),
      service.getHistory(),
    ]);
    if (stateResult.status === 'fulfilled') {
      const attendanceState = stateResult.value;

      const todayRecord =
        historyResult.status === 'fulfilled'
          ? historyResult.value.find(
              (record) => new Date(record.date).toDateString() === new Date().toDateString()
            )
          : undefined;

      if (attendanceState.status === 'not-checked-in' && todayRecord?.checkOutAt) {
        setState({
          ...attendanceState,
          status: 'checked-out',
          checkInAt: todayRecord.checkInAt,
          checkOutAt: todayRecord.checkOutAt,
        });
      } else {
        setState(attendanceState);
      }
    } else {
      setError(
        stateResult.reason instanceof Error
          ? stateResult.reason.message
          : 'Attendance could not be loaded. Please retry.'
      );
    }
    if (historyResult.status === 'fulfilled') {
      setHistory(historyResult.value);
    } else {
      setHistoryError(
        historyResult.reason instanceof Error
          ? historyResult.reason.message
          : 'Attendance history could not be loaded.'
      );
    }
    setLoading(false);
    setHistoryLoading(false);
  }, [service]);

  useEffect(() => {
    void load();
  }, [load]);

  const runAction = useCallback(
    async (action: 'checkIn' | 'startBreak' | 'endBreak' | 'checkOut') => {
      if (inFlight.current) return;
      inFlight.current = true;
      setBusy(true);
      setError('');
      setNotice('');
      const successMessages = {
        checkIn: 'You’re checked in. Have a great day!',
        startBreak: 'Your break has started.',
        endBreak: 'Welcome back. Your break has ended.',
        checkOut: 'You’ve checked out for today.',
      };
      try {
        await service[action]();
        setNotice(successMessages[action]);
        await load();
      } catch (reason) {
        setError(
          reason instanceof Error
            ? reason.message
            : 'Attendance could not be updated. Please retry.'
        );
      } finally {
        inFlight.current = false;
        setBusy(false);
      }
    },
    [load, service]
  );

  const dismissMessages = useCallback(() => {
    setNotice('');
    setError('');
  }, []);

  return {
    state,
    history,
    loading,
    historyLoading,
    error,
    historyError,
    busy,
    notice,
    runAction,
    retry: load,
    dismissMessages,
  };
}
