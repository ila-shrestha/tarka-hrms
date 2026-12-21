"use client";

import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";

export function useManagerData<T>(endpoint: string, refreshInterval = 0) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(value => value + 1), []);

  useEffect(() => {
    let active = true;
    let pending = false;
    setLoading(true);
    setError("");
    setData(null);

    async function load() {
      if (pending) return;
      pending = true;
      try {
        const result = await apiRequest(endpoint);
        if (active) { setData(result as T); setError(""); }
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load this information.");
      } finally {
        pending = false;
        if (active) setLoading(false);
      }
    }

    void load();
    const timer = refreshInterval ? window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, refreshInterval) : undefined;
    return () => { active = false; if (timer) window.clearInterval(timer); };
  }, [endpoint, revision, refreshInterval]);

  return { data, loading, error, refresh };
}