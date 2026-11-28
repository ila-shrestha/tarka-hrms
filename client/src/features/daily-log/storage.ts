import type { DailyWorkLog, SubmissionStatus, TaskStatus } from "./types";

const DAILY_LOG_STORAGE_KEY = "synergy-daily-work-logs-v1";

const taskStatuses: TaskStatus[] = [
  "not-started",
  "in-progress",
  "completed",
  "blocked",
];
const submissionStatuses: SubmissionStatus[] = [
  "draft",
  "submitted",
  "reviewed",
  "revision-requested",
];

function isDailyWorkLog(value: unknown): value is DailyWorkLog {
  if (!value || typeof value !== "object") return false;
  const log = value as Partial<DailyWorkLog>;
  return (
    typeof log.date === "string" &&
    Array.isArray(log.entries) &&
    typeof log.blockers === "string" &&
    typeof log.tomorrowPlan === "string" &&
    submissionStatuses.includes(log.submissionStatus as SubmissionStatus) &&
    Number.isFinite(log.updatedAt) &&
    log.entries.every(
      (entry) =>
        typeof entry.id === "string" &&
        typeof entry.title === "string" &&
        typeof entry.description === "string" &&
        taskStatuses.includes(entry.taskStatus) &&
        (entry.timeSource === "f01" || entry.timeSource === "manual") &&
        (entry.trackedSessionId === null ||
          typeof entry.trackedSessionId === "string") &&
        Number.isFinite(entry.manualMinutes),
    )
  );
}

export function readDailyWorkLog(date: string): DailyWorkLog | null {
  try {
    const raw = localStorage.getItem(DAILY_LOG_STORAGE_KEY);
    if (!raw) return null;
    const logs: unknown = JSON.parse(raw);
    if (!Array.isArray(logs)) return null;
    const candidate = logs.find(
      (item): item is DailyWorkLog =>
        isDailyWorkLog(item) && item.date === date,
    );
    return candidate ?? null;
  } catch {
    return null;
  }
}

export function writeDailyWorkLog(log: DailyWorkLog): void {
  const raw = localStorage.getItem(DAILY_LOG_STORAGE_KEY);
  const parsed: unknown = raw ? JSON.parse(raw) : [];
  const logs = Array.isArray(parsed)
    ? parsed.filter((item): item is DailyWorkLog => isDailyWorkLog(item))
    : [];
  const next = logs.filter((item) => item.date !== log.date);
  next.push(log);
  localStorage.setItem(DAILY_LOG_STORAGE_KEY, JSON.stringify(next));
}

export function createEmptyDailyWorkLog(date: string): DailyWorkLog {
  return {
    date,
    entries: [],
    blockers: "",
    tomorrowPlan: "",
    submissionStatus: "draft",
    updatedAt: Date.now(),
  };
}
