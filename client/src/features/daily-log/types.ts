export type TaskStatus = "not-started" | "in-progress" | "completed" | "blocked";

export type SubmissionStatus =
  | "draft"
  | "submitted"
  | "reviewed"
  | "revision-requested";

export type EntryTimeSource = "f01" | "manual";

export interface DailyLogEntry {
  id: string;
  title: string;
  description: string;
  taskStatus: TaskStatus;
  timeSource: EntryTimeSource;
  trackedSessionId: string | null;
  manualMinutes: number;
}

export interface DailyWorkLog {
  date: string;
  entries: DailyLogEntry[];
  blockers: string;
  tomorrowPlan: string;
  submissionStatus: SubmissionStatus;
  updatedAt: number;
}

export interface DayWorkSession {
  id: string;
  startAt: number;
  endAt: number;
  durationSeconds: number;
}
