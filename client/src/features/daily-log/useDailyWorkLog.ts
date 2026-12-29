import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "../../lib/api";
import {
  formatDuration,
  useWorkSessions,
  type WorkSession,
} from "../../hooks/useWorkSessions";
import {
  createEmptyDailyWorkLog,
  readDailyWorkLog,
  writeDailyWorkLog,
} from "./storage";
import type {
  DailyLogEntry,
  DailyWorkLog,
  DayWorkSession,
  SubmissionStatus,
  TaskStatus,
} from "./types";

function dateKey(timestamp: number): string {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateBounds(date: string): [number, number] {
  const start = new Date(`${date}T00:00:00`);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return [start.getTime(), end.getTime()];
}

function getDaySession(
  session: WorkSession,
  startOfDay: number,
  endOfDay: number,
): DayWorkSession | null {
  const startAt = Math.max(session.startAt, startOfDay);
  const endAt = Math.min(session.endAt, endOfDay);
  if (endAt <= startAt) return null;
  return {
    id: session.id,
    startAt,
    endAt,
    durationSeconds: Math.floor((endAt - startAt) / 1000),
  };
}

function makeEntry(): DailyLogEntry {
  return {
    id: crypto.randomUUID(),
    title: "",
    description: "",
    taskStatus: "in-progress",
    timeSource: "f01",
    trackedSessionId: null,
    manualMinutes: 0,
  };
}

export function useDailyWorkLog() {
  const work = useWorkSessions();
  const [selectedDate, setSelectedDate] = useState(() =>
    dateKey(Date.now()),
  );
  const [log, setLog] = useState<DailyWorkLog | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(() => {
    if (!work.loaded) return;
    try {
      setLog(readDailyWorkLog(selectedDate) ?? createEmptyDailyWorkLog(selectedDate));
      setError("");
      setLoaded(true);
    } catch {
      setError("Could not load this day’s log. Retry or choose another date.");
      setLoaded(true);
    }
  }, [selectedDate, work.loaded]);

  useEffect(() => {
    const timeoutId = window.setTimeout(load, 0);
    return () => window.clearTimeout(timeoutId);
  }, [load]);

  const sessions = useMemo(() => {
    const [startOfDay, endOfDay] = dateBounds(selectedDate);
    return work.allSessions
      .map((session) => getDaySession(session, startOfDay, endOfDay))
      .filter((session): session is DayWorkSession => session !== null)
      .sort((left, right) => left.startAt - right.startAt);
  }, [selectedDate, work.allSessions]);

  const activeSeconds = useMemo(() => {
    if (!work.startAt || dateKey(work.now) !== selectedDate) return 0;
    const [startOfDay, endOfDay] = dateBounds(selectedDate);
    const startAt = Math.max(work.startAt, startOfDay);
    const endAt = Math.min(work.now, endOfDay);
    return Math.max(0, Math.floor((endAt - startAt) / 1000));
  }, [selectedDate, work.now, work.startAt]);

  const trackedSeconds = sessions.reduce(
    (total, session) => total + session.durationSeconds,
    activeSeconds,
  );
  const assignedSeconds = (log?.entries ?? []).reduce((total, entry) => {
    if (entry.timeSource === "manual") return total;
    const session = sessions.find(
      (candidate) => candidate.id === entry.trackedSessionId,
    );
    return total + (session?.durationSeconds ?? 0);
  }, 0);
  const unallocatedSeconds = Math.max(0, trackedSeconds - assignedSeconds);
  const taskCounts = useMemo(
    () => ({
      total: log?.entries.length ?? 0,
      completed:
        log?.entries.filter((entry) => entry.taskStatus === "completed")
          .length ?? 0,
      inProgress:
        log?.entries.filter((entry) => entry.taskStatus === "in-progress")
          .length ?? 0,
      blocked:
        log?.entries.filter((entry) => entry.taskStatus === "blocked").length ??
        0,
    }),
    [log?.entries],
  );

  const selectDate = useCallback((date: string) => {
    if (!date) return;
    setLoaded(false);
    setSelectedDate(date);
    setNotice("");
  }, []);

  const updateEntry = useCallback(
    (id: string, changes: Partial<DailyLogEntry>) => {
      const assignedSession = changes.trackedSessionId;
      if (
        assignedSession &&
        log?.entries.some(
          (entry) =>
            entry.id !== id && entry.trackedSessionId === assignedSession,
        )
      ) {
        setError("A tracked work session can only be linked to one task.");
        return;
      }
      setLog((current) => {
        if (!current) return current;
        const nextEntries = current.entries.map((entry) =>
          entry.id === id ? { ...entry, ...changes } : entry,
        );
        return { ...current, entries: nextEntries };
      });
      setError("");
    },
    [log?.entries],
  );

  const addEntry = useCallback(() => {
    setLog((current) =>
      current ? { ...current, entries: [...current.entries, makeEntry()] } : current,
    );
  }, []);

  const removeEntry = useCallback((id: string) => {
    setLog((current) =>
      current
        ? { ...current, entries: current.entries.filter((entry) => entry.id !== id) }
        : current,
    );
  }, []);

  const updateNotes = useCallback(
    (field: "blockers" | "tomorrowPlan", value: string) => {
      setLog((current) => (current ? { ...current, [field]: value } : current));
    },
    [],
  );

  const persist = useCallback((next: DailyWorkLog, message: string) => {
    try {
      const saved = { ...next, updatedAt: Date.now() };
      writeDailyWorkLog(saved);
      setLog(saved);
      setError("");
      setNotice(message);
    } catch {
      setError("This log could not be saved in browser storage. Retry after checking storage settings.");
    }
  }, []);

  const saveDraft = useCallback(() => {
    if (!log) return;
    persist({ ...log, submissionStatus: "draft" }, "Draft saved on this device.");
  }, [log, persist]);

  const submit = useCallback(async () => {
    if (!log) return;
    if (submitting) return;
    if (log.entries.some((entry) => !entry.title.trim())) {
      setError("Add a title to each task before submitting the log.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await apiRequest("/daily-logs/submit", {
        method: "POST",
        body: JSON.stringify({ date: log.date, entries: log.entries, blockers: log.blockers }),
      });
      persist({ ...log, submissionStatus: "submitted" }, "Daily work log submitted.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Daily work log could not be submitted.");
    } finally {
      setSubmitting(false);
    }
  }, [log, persist, submitting]);

  const updateSubmissionStatus = useCallback(
    (submissionStatus: SubmissionStatus) => {
      if (!log) return;
      persist(
        { ...log, submissionStatus },
        `Status updated to ${submissionStatus.replace("-", " ")}.`,
      );
    },
    [log, persist],
  );

  const retry = useCallback(() => {
    setLoaded(false);
    work.retry();
    window.setTimeout(load, 0);
  }, [load, work.retry]);

  const entryDuration = useCallback(
    (entry: DailyLogEntry) => {
      if (entry.timeSource === "manual") return entry.manualMinutes * 60;
      return (
        sessions.find((session) => session.id === entry.trackedSessionId)
          ?.durationSeconds ?? 0
      );
    },
    [sessions],
  );

  return {
    selectedDate,
    selectDate,
    log,
    loaded: loaded && work.loaded,
    error: error || work.error,
    notice,
    dismissNotice: () => setNotice(""),
    sessions,
    activeSeconds,
    trackedSeconds,
    assignedSeconds,
    unallocatedSeconds,
    taskCounts,
    entryDuration,
    updateEntry,
    addEntry,
    removeEntry,
    updateNotes,
    saveDraft,
    submit,
    submitting,
    updateSubmissionStatus,
    retry,
  };
}

export { formatDuration, dateKey };
