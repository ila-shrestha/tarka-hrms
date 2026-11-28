import { useCallback, useEffect, useMemo, useState } from "react";

export const WORK_SESSIONS_STORAGE_KEY = "synergy-work-sessions-v1";
const MAX_SESSION_AGE = 18 * 60 * 60 * 1000;

export interface WorkSession {
  id: string;
  startAt: number;
  endAt: number;
  durationSeconds: number;
}

interface StoredWorkData {
  sessions: WorkSession[];
  activeStartAt: number | null;
  loaded: boolean;
  error: string;
}

function readStoredSessions() {
  try {
    const value = JSON.parse(localStorage.getItem(WORK_SESSIONS_STORAGE_KEY) || "{}");
    const sessions = Array.isArray(value.sessions) ? value.sessions : [];
    const now = Date.now();
    const validSessions = sessions.filter((session) =>
      Number.isFinite(session.startAt) && Number.isFinite(session.endAt) &&
      session.endAt >= session.startAt && session.endAt <= now + 60_000,
    );
    let active = Number.isFinite(value.activeStartAt) ? value.activeStartAt : null;
    let error = "";
    if (active !== null && (active > now + 60_000 || now - active > MAX_SESSION_AGE)) {
      active = null;
      error = "An interrupted session was cleared because it was over 18 hours old or had an invalid timestamp.";
    }
    if (validSessions.length !== sessions.length) error = "Some invalid session records were skipped.";
    return { sessions: validSessions, activeStartAt: active, error };
  } catch {
    return { sessions: [], activeStartAt: null, error: "Saved work data could not be read. Start a new session or retry." };
  }
}

export function useWorkSessions() {
  const [stored, setStored] = useState<StoredWorkData>({ sessions: [], activeStartAt: null, loaded: false, error: "" });
  const [now, setNow] = useState(() => Date.now());
  const [notice, setNotice] = useState("");

  const load = useCallback(() => {
    try {
      const data = readStoredSessions();
      setStored({ ...data, loaded: true });
      setNow(Date.now());
    } catch {
      setStored((current) => ({ ...current, loaded: true, error: "Work data could not be loaded. Please retry." }));
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(load, 0);
    return () => window.clearTimeout(id);
  }, [load]);
  useEffect(() => {
    if (!stored.loaded) return undefined;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [stored.loaded]);

  useEffect(() => {
    if (!stored.loaded) return;
    try {
      localStorage.setItem(WORK_SESSIONS_STORAGE_KEY, JSON.stringify({ sessions: stored.sessions, activeStartAt: stored.activeStartAt }));
    } catch {
      window.setTimeout(() => setStored((current) => ({ ...current, error: "Work data could not be saved. Check browser storage settings." })), 0);
    }
  }, [stored.activeStartAt, stored.loaded, stored.sessions]);

  const startWork = useCallback(() => {
    if (stored.activeStartAt !== null) return;
    setStored((current) => ({ ...current, activeStartAt: Date.now(), error: "" }));
    setNotice("");
  }, [stored.activeStartAt]);

  const endWork = useCallback(() => {
    if (stored.activeStartAt === null) return;
    const endAt = Date.now();
    const durationSeconds = Math.floor((endAt - stored.activeStartAt) / 1000);
    if (durationSeconds < 0 || durationSeconds > MAX_SESSION_AGE / 1000) {
      setStored((current) => ({ ...current, activeStartAt: null, error: "This session had an invalid duration and was cleared." }));
      return;
    }
    const session = { id: `${stored.activeStartAt}-${endAt}`, startAt: stored.activeStartAt, endAt, durationSeconds };
    setStored((current) => ({ ...current, sessions: [session, ...current.sessions], activeStartAt: null, error: "" }));
    setNotice(`Work session completed · ${formatDuration(durationSeconds)}`);
    setNow(endAt);
  }, [stored.activeStartAt]);

  const todaySessions = useMemo(() => stored.sessions.filter((session) => isSameDay(session.startAt, now) || isSameDay(session.endAt, now)), [stored.sessions, now]);
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(dayStart);
  dayEnd.setDate(dayEnd.getDate() + 1);
  const todayTotal = stored.sessions.reduce((total, session) => total + overlapSeconds(session.startAt, session.endAt, dayStart.getTime(), Math.min(dayEnd.getTime(), now)), 0);
  const activeTodayTotal = stored.activeStartAt === null ? 0 : overlapSeconds(stored.activeStartAt, now, dayStart.getTime(), Math.min(dayEnd.getTime(), now));
  const currentDuration = stored.activeStartAt === null ? 0 : Math.max(0, Math.floor((now - stored.activeStartAt) / 1000));
  const weekly = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now);
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (6 - index));
    const start = date.getTime();
    const end = new Date(date);
    end.setDate(end.getDate() + 1);
    const seconds = stored.sessions.reduce((sum, session) => sum + overlapSeconds(session.startAt, session.endAt, start, Math.min(end.getTime(), now)), 0);
    const liveSeconds = stored.activeStartAt === null ? 0 : overlapSeconds(stored.activeStartAt, now, start, Math.min(end.getTime(), now));
    return { day: date.toLocaleDateString(undefined, { weekday: "short" }), hours: (seconds + liveSeconds) / 3600, today: index === 6, actual: true };
  }), [stored.sessions, stored.activeStartAt, now]);

  return { loaded: stored.loaded, error: stored.error, notice, dismissNotice: () => setNotice(""), isWorking: stored.activeStartAt !== null,
    startAt: stored.activeStartAt, now, allSessions: stored.sessions, currentDuration, todayTotal: todayTotal + activeTodayTotal, completedCount: todaySessions.length,
    sessions: todaySessions, weekly, startWork, endWork, retry: load };
}

export function formatDuration(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  return [Math.floor(safe / 3600), Math.floor((safe % 3600) / 60), safe % 60].map((part) => String(part).padStart(2, "0")).join(":");
}

function isSameDay(timestamp, reference) {
  return new Date(timestamp).toDateString() === new Date(reference).toDateString();
}

function overlapSeconds(start, end, rangeStart, rangeEnd) {
  return Math.max(0, Math.floor((Math.min(end, rangeEnd) - Math.max(start, rangeStart)) / 1000));
}
