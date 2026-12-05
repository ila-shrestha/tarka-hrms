"use client";

import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";
import type { HrDashboardData } from "./types";
import { createHrPreviewData } from "./previewData";

const monthStart = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
};

const localDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const emptyData: HrDashboardData = {
  employees: [], departments: [], hours: [], pendingLeaves: [], ratings: [], reviews: [], cycles: [], attendance: null, taskCompletion: [],
};

export function useHrDashboard(previewMode = false) {
  const [data, setData] = useState<HrDashboardData>(() => previewMode ? createHrPreviewData() : emptyData);
  const [loading, setLoading] = useState(!previewMode);
  const [errors, setErrors] = useState<string[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    if (previewMode) return () => { cancelled = true; };
    const load = async () => {
      setLoading(true);
      setErrors([]);
      const resources = await Promise.allSettled([
        apiRequest("/employees?limit=200"),
        apiRequest("/reports/headcount"),
        apiRequest(`/reports/hours?month=${monthStart()}`),
        apiRequest("/leave/requests/pending"),
        apiRequest("/reports/ratings"),
        apiRequest("/performance/reviews/organization"),
        apiRequest("/performance/cycles"),
        apiRequest(`/reports/attendance?date=${localDay(new Date())}&timezoneOffset=${new Date().getTimezoneOffset()}`),
        apiRequest("/reports/tasks"),
      ]);
      if (cancelled) return;

      const value = (index: number) => resources[index].status === "fulfilled" ? resources[index].value : null;
      const failures = resources.flatMap((resource, index) => resource.status === "rejected"
        ? [`${["Employee directory", "Department headcount", "Monthly hours", "Leave approvals", "Performance ratings", "Review progress", "Review calendar", "Attendance summary", "Task accountability"][index]}: ${resource.reason instanceof Error ? resource.reason.message : "Could not load data."}`]
        : []);
      setData({
        employees: value(0)?.employees ?? [],
        departments: value(1)?.data ?? [],
        hours: value(2)?.data ?? [],
        pendingLeaves: value(3)?.requests ?? [],
        ratings: value(4)?.data ?? [],
        reviews: value(5)?.data ?? [],
        cycles: value(6)?.data ?? [],
        attendance: value(7)?.data ?? null,
        taskCompletion: value(8)?.data?.employees ?? [],
      });
      setErrors(failures);
      setLoading(false);
    };
    void load();
    return () => { cancelled = true; };
  }, [refreshKey, previewMode]);

  const refresh = useCallback(() => setRefreshKey((key) => key + 1), []);
  return { data, loading, errors, refresh };
}
