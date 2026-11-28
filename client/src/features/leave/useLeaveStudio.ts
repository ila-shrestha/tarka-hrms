"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import mockLeaveService from "./mockLeaveService";
import type {
  LeaveBalance,
  LeaveRequest,
  LeaveService,
  LeaveType,
  SubmitLeaveRequestInput,
} from "./types";

interface LeaveStudioData {
  leaveTypes: LeaveType[];
  balances: LeaveBalance[];
  requests: LeaveRequest[];
  loading: boolean;
  submitting: boolean;
  cancellingId: string | null;
  error: string;
  notice: string;
  refresh: () => Promise<void>;
  submitRequest: (input: SubmitLeaveRequestInput) => Promise<boolean>;
  cancelRequest: (requestId: string) => Promise<boolean>;
  dismissMessages: () => void;
}

export function useLeaveStudio(service: LeaveService = mockLeaveService): LeaveStudioData {
  const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>([]);
  const [balances, setBalances] = useState<LeaveBalance[]>([]);
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const actionInFlight = useRef(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    const [typesResult, balancesResult, requestsResult] = await Promise.allSettled([
      service.getLeaveTypes(),
      service.getBalances(),
      service.getRequests(),
    ]);
    const errors: string[] = [];
    if (typesResult.status === "fulfilled") setLeaveTypes(typesResult.value);
    else errors.push("Leave types could not be loaded.");
    if (balancesResult.status === "fulfilled") setBalances(balancesResult.value);
    else errors.push("Leave balances could not be loaded.");
    if (requestsResult.status === "fulfilled") setRequests(requestsResult.value);
    else errors.push("Leave history could not be loaded.");
    setError(errors.join(" "));
    setLoading(false);
  }, [service]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const submitRequest = useCallback(async (input: SubmitLeaveRequestInput) => {
    if (actionInFlight.current) return false;
    actionInFlight.current = true;
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      await service.submitRequest(input);
      setNotice("Your leave request has been submitted.");
      await refresh();
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Your request could not be submitted. Please try again.");
      return false;
    } finally {
      actionInFlight.current = false;
      setSubmitting(false);
    }
  }, [refresh, service]);

  const cancelRequest = useCallback(async (requestId: string) => {
    if (actionInFlight.current) return false;
    actionInFlight.current = true;
    setCancellingId(requestId);
    setError("");
    setNotice("");
    try {
      await service.cancelRequest(requestId);
      setNotice("The leave request was cancelled.");
      await refresh();
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The leave request could not be cancelled.");
      return false;
    } finally {
      actionInFlight.current = false;
      setCancellingId(null);
    }
  }, [refresh, service]);

  const dismissMessages = useCallback(() => {
    setError("");
    setNotice("");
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
    refresh,
    submitRequest,
    cancelRequest,
    dismissMessages,
  };
}
