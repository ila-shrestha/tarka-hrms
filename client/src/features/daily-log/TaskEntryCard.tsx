import { Clock3, Link2, Trash2 } from "lucide-react";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../../components/ui/card";
import { formatDuration } from "../../hooks/useWorkSessions";
import type {
  DailyLogEntry,
  DayWorkSession,
  TaskStatus,
} from "./types";

interface TaskEntryCardProps {
  entry: DailyLogEntry;
  number: number;
  sessions: DayWorkSession[];
  durationSeconds: number;
  onUpdate: (changes: Partial<DailyLogEntry>) => void;
  onRemove: () => void;
}

const statusLabels: Record<TaskStatus, string> = {
  "not-started": "Not started",
  "in-progress": "In progress",
  completed: "Completed",
  blocked: "Blocked",
};

export default function TaskEntryCard({
  entry,
  number,
  sessions,
  durationSeconds,
  onUpdate,
  onRemove,
}: TaskEntryCardProps) {
  const titleId = `task-title-${entry.id}`;
  const descriptionId = `task-description-${entry.id}`;
  const sessionId = `task-session-${entry.id}`;
  const timeModeId = `task-time-mode-${entry.id}`;

  return (
    <Card className="task-entry-card">
      <CardHeader className="task-entry-header">
        <div className="task-entry-number">{String(number).padStart(2, "0")}</div>
        <div className="task-entry-heading">
          <CardTitle>Task entry {number}</CardTitle>
          <Badge
            variant={entry.taskStatus === "completed" ? "complete" : entry.taskStatus === "blocked" ? "destructive" : "subtle"}
          >
            {statusLabels[entry.taskStatus]}
          </Badge>
        </div>
        <Button
          variant="ghost"
          className="log-remove-button"
          onClick={onRemove}
          aria-label={`Remove task entry ${number}`}
        >
          <Trash2 size={16} />
        </Button>
      </CardHeader>
      <CardContent className="task-entry-content">
        <div className="task-fields-row">
          <div className="log-field task-title-field">
            <label htmlFor={titleId}>Task title</label>
            <input
              id={titleId}
              value={entry.title}
              onChange={(event) => onUpdate({ title: event.target.value })}
              placeholder="What did you work on?"
              maxLength={120}
            />
          </div>
          <div className="log-field task-status-field">
            <label htmlFor={`task-status-${entry.id}`}>Status</label>
            <select
              id={`task-status-${entry.id}`}
              value={entry.taskStatus}
              onChange={(event) =>
                onUpdate({ taskStatus: event.target.value as TaskStatus })
              }
            >
              {Object.entries(statusLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="log-field">
          <label htmlFor={descriptionId}>Description</label>
          <textarea
            id={descriptionId}
            rows={2}
            value={entry.description}
            onChange={(event) => onUpdate({ description: event.target.value })}
            placeholder="Add a short note about the work or outcome."
            maxLength={600}
          />
        </div>
        <div className="entry-time-row">
          <div className="entry-time-heading">
            <span className="entry-time-title"><Clock3 size={15} /> Time spent</span>
            <div className="time-mode-switch" role="group" aria-labelledby={timeModeId}>
              <span className="sr-only" id={timeModeId}>Time source</span>
              <button
                type="button"
                className={entry.timeSource === "f01" ? "time-mode-active" : ""}
                onClick={() => onUpdate({ timeSource: "f01" })}
              >
                <Link2 size={13} /> F01
              </button>
              <button
                type="button"
                className={entry.timeSource === "manual" ? "time-mode-active" : ""}
                onClick={() => onUpdate({ timeSource: "manual", trackedSessionId: null })}
              >
                Manual
              </button>
            </div>
          </div>
          {entry.timeSource === "f01" ? (
            <div className="session-time-control">
              <select
                id={sessionId}
                aria-label="Link a recorded F01 work session"
                value={entry.trackedSessionId ?? ""}
                onChange={(event) =>
                  onUpdate({ trackedSessionId: event.target.value || null })
                }
              >
                <option value="">Choose a tracked session</option>
                {sessions.map((session, index) => (
                  <option key={session.id} value={session.id}>
                    Session {index + 1} · {new Date(session.startAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} · {formatDuration(session.durationSeconds)}
                  </option>
                ))}
              </select>
              <strong>{formatDuration(durationSeconds)}</strong>
            </div>
          ) : (
            <div className="manual-time-control">
              <span>Untracked minutes</span>
              <input
                type="number"
                min="0"
                max="1440"
                step="1"
                value={entry.manualMinutes}
                onChange={(event) =>
                  onUpdate({ manualMinutes: Math.max(0, Number(event.target.value)) })
                }
                aria-label="Untracked time in minutes"
              />
              <span>min</span>
              <strong>{formatDuration(durationSeconds)}</strong>
            </div>
          )}
          <p className="entry-time-hint">
            {entry.timeSource === "f01"
              ? "Linked time is read from your F01 session and can’t be changed here."
              : "Use manual time only for work that was not captured in F01."}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
