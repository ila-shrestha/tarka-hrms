import { useCallback, useEffect, useState } from 'react';
import realLeaveService from './leaveService';
import type {
  LeaveBalance,
  LeaveRequest,
  LeaveService,
  LeaveType,
  SubmitLeaveRequestInput,
} from './types';

export interface LeaveStudioData {
  leaveTypes: LeaveType[];
  balances: LeaveBalance[];
  requests: LeaveRequest[];
  loading: boolean;
  submitting: boolean;
  cancellingId: string | null;
  error: string | null;
  notice: string | null;
  submitRequest: (input: SubmitLeaveRequestInput) => Promise<boolean>;
  cancelRequest: (requestId: string) => Promise<boolean>;
  refresh: () => Promise<void>;
  clearNotice: () => void;
  dismissMessages: () => void;
}

export function useLeaveStudio(service: LeaveService = realLeaveService): LeaveStudioData {
  const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>([]);
  const [balances, setBalances] = useState<LeaveBalance[]>([]);
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);

    const results = await Promise.allSettled([
      service.getLeaveTypes(),
      service.getBalances(),
      service.getRequests(),
    ]);

    const [typesResult, balancesResult, requestsResult] = results;

    if (typesResult.status === 'fulfilled') {
      setLeaveTypes(typesResult.value);
    }

    if (balancesResult.status === 'fulfilled') {
      setBalances(balancesResult.value);
    }

    if (requestsResult.status === 'fulfilled') {
      setRequests(requestsResult.value);
    }

    const failedResult = results.find((result) => result.status === 'rejected');

    if (failedResult?.status === 'rejected') {
      setError(
        failedResult.reason instanceof Error
          ? failedResult.reason.message
          : 'Unable to load leave information.'
      );
    }

    setLoading(false);
  }, [service]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const submitRequest = useCallback(
    async (input: SubmitLeaveRequestInput): Promise<boolean> => {
      setSubmitting(true);
      setError(null);
      setNotice(null);

      try {
        await service.submitRequest(input);
        setNotice('Your leave request was submitted successfully.');
        await refresh();
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to submit your leave request.');
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [service, refresh]
  );

  const cancelRequest = useCallback(
    async (requestId: string): Promise<boolean> => {
      setCancellingId(requestId);
      setError(null);
      setNotice(null);

      try {
        await service.cancelRequest(requestId);
        setNotice('Your leave request was cancelled successfully.');
        await refresh();
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to cancel your leave request.');
        return false;
      } finally {
        setCancellingId(null);
      }
    },
    [service, refresh]
  );

  const dismissMessages = useCallback(() => {
    setError(null);
    setNotice(null);
  }, []);

  return {
    leaveTypes,
    balances,
    requests,
    loading,
    submitting,
    cancellingId,
    error,
    notice,
    submitRequest,
    cancelRequest,
    refresh,
    clearNotice: dismissMessages,
    dismissMessages,
  };
}
