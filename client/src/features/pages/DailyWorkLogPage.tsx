"use client";

import { useMemo } from "react";
import {
  AlertCircle,
  CalendarDays,
  Check,
  ChevronDown,
  Plus,
  Send,
} from "lucide-react";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
import { Skeleton } from "../../components/ui/skeleton";
import ActivityOverview from "../daily-log/ActivityOverview";
import LogNotesCard from "../daily-log/LogNotesCard";
import TaskEntryCard from "../daily-log/TaskEntryCard";
import {
  formatDuration,
  useDailyWorkLog,
} from "../daily-log/useDailyWorkLog";
import type { SubmissionStatus } from "../daily-log/types";

const submissionLabels: Record<SubmissionStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  reviewed: "Reviewed",
  "revision-requested": "Revision requested",
};

function dateLabel(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}

function DailyLogSkeleton() {
  return (
    <div className="daily-log-loading" aria-label="Loading daily work log">
      <Skeleton className="daily-log-hero-skeleton" />
      <div className="daily-log-column-skeletons">
        <Skeleton className="daily-log-list-skeleton" />
        <Skeleton className="daily-log-notes-skeleton" />
      </div>
    </div>
  );
}

export default function DailyWorkLogPage() {
  const dailyLog = useDailyWorkLog();
  const log = dailyLog.log;
  const today = useMemo(() => {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${now.getFullYear()}-${month}-${day}`;
  }, []);

  return (
    <main className="daily-log-page">
      <header className="daily-log-heading">
        <div>
          <h1>Daily work log</h1>
          <p>Capture the work behind your hours, and set up tomorrow.</p>
        </div>
        <div className="daily-log-date-control">
          <label htmlFor="daily-log-date"><CalendarDays size={16} /> Work date</label>
          <input
            id="daily-log-date"
            type="date"
            value={dailyLog.selectedDate}
            max={today}
            onChange={(event) => dailyLog.selectDate(event.target.value)}
          />
          {dailyLog.selectedDate !== today && (
            <Button variant="ghost" onClick={() => dailyLog.selectDate(today)}>Today</Button>
          )}
        </div>
      </header>

      {!dailyLog.loaded ? (
        <DailyLogSkeleton />
      ) : (
        <>
          {dailyLog.error && (
            <div className="daily-log-error" role="alert">
              <AlertCircle size={17} />
              <span>{dailyLog.error}</span>
              <Button variant="ghost" onClick={dailyLog.retry}>Retry</Button>
            </div>
          )}

          {dailyLog.notice && (
            <div className="daily-log-notice" role="status">
              <Check size={16} /> {dailyLog.notice}
              <button type="button" onClick={dailyLog.dismissNotice} aria-label="Dismiss message">×</button>
            </div>
          )}

          <ActivityOverview
            dateLabel={dateLabel(dailyLog.selectedDate)}
            trackedSeconds={dailyLog.trackedSeconds}
            sessionCount={dailyLog.sessions.length}
            active={dailyLog.activeSeconds > 0}
            taskCount={dailyLog.taskCounts.total}
            completedTaskCount={dailyLog.taskCounts.completed}
            inProgressTaskCount={dailyLog.taskCounts.inProgress}
            blockedTaskCount={dailyLog.taskCounts.blocked}
          />

          <div className="daily-log-body">
            <section className="daily-log-tasks" aria-labelledby="daily-log-tasks-title">
              <div className="daily-log-section-heading">
                <div>
                  <h2 id="daily-log-tasks-title">What did you work on?</h2>
                  <p>Add tasks and describe your progress.</p>
                </div>
                <Button variant="outline" className="add-task-button" onClick={dailyLog.addEntry}>
                  <Plus size={16} /> Add task
                </Button>
              </div>

              {log?.entries.length ? (
                <div className="task-entry-list">
                  {log.entries.map((entry, index) => {
                    const assignedElsewhere = new Set(
                      log.entries
                        .filter((other) => other.id !== entry.id)
                        .map((other) => other.trackedSessionId)
                        .filter((id): id is string => id !== null),
                    );
                    return (
                      <TaskEntryCard
                        key={entry.id}
                        entry={entry}
                        number={index + 1}
                        sessions={dailyLog.sessions.filter(
                          (session) =>
                            !assignedElsewhere.has(session.id) ||
                            session.id === entry.trackedSessionId,
                        )}
                        durationSeconds={dailyLog.entryDuration(entry)}
                        onUpdate={(changes) => dailyLog.updateEntry(entry.id, changes)}
                        onRemove={() => dailyLog.removeEntry(entry.id)}
                      />
                    );
                  })}
                </div>
              ) : (
                <Card className="daily-log-empty-state">
                  <CardContent>
                    <span className="empty-log-icon"><CalendarDays size={21} /></span>
                    <h3>No task notes yet</h3>
                    <p>Add a task to describe what you worked on today.</p>
                    <Button variant="start" onClick={dailyLog.addEntry}><Plus size={16} /> Add your first task</Button>
                  </CardContent>
                </Card>
              )}
            </section>

            <aside className="daily-log-notes" aria-label="Daily notes">
              <LogNotesCard
                kind="blockers"
                value={log?.blockers ?? ""}
                onChange={(value) => dailyLog.updateNotes("blockers", value)}
              />
              <LogNotesCard
                kind="tomorrow"
                value={log?.tomorrowPlan ?? ""}
                onChange={(value) => dailyLog.updateNotes("tomorrowPlan", value)}
              />
              <Card className="workflow-card">
                <CardContent>
                  <div className="workflow-card-heading">
                    <div><h3>Submission status</h3></div>
                    <Badge variant={log?.submissionStatus === "reviewed" ? "complete" : log?.submissionStatus === "revision-requested" ? "destructive" : "subtle"}>
                      {submissionLabels[log?.submissionStatus ?? "draft"]}
                    </Badge>
                  </div>
                  <label htmlFor="submission-status">Status</label>
                  <div className="workflow-select-wrap">
                    <select
                      id="submission-status"
                      value={log?.submissionStatus ?? "draft"}
                      onChange={(event) => dailyLog.updateSubmissionStatus(event.target.value as SubmissionStatus)}
                    >
                      {Object.entries(submissionLabels).map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                    <ChevronDown size={15} />
                  </div>
                </CardContent>
              </Card>
            </aside>
          </div>

          <footer className="daily-log-footer">
            <div className="daily-log-save-copy">
              <span>Hours today: <strong>{formatDuration(dailyLog.trackedSeconds)}</strong></span>
            </div>
            <div className="daily-log-actions">
              <Button variant="outline" onClick={dailyLog.saveDraft}>Save Draft</Button>
              <Button variant="start" disabled={dailyLog.submitting} onClick={() => void dailyLog.submit()}><Send size={15} /> {dailyLog.submitting ? "Submitting…" : "Submit log"}</Button>
            </div>
          </footer>
        </>
      )}
    </main>
  );
}
