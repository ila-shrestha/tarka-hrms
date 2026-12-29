"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, CircleAlert, Clock3, ListChecks, RotateCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiRequest } from "@/lib/api";
import { useWorkSessions } from "@/hooks/useWorkSessions";
import WorkTimer from "@/components/work-hours/WorkTimer";
import WorkStats from "@/components/work-hours/WorkStats";
import { readTaskDetails } from "@/lib/taskDetails";

type TaskAssignment = {
  assignmentId: number;
  taskId: number;
  title: string;
  description?: string | null;
  priority: "low" | "medium" | "high";
  dueDate?: string | null;
  status: "todo" | "in_progress" | "done";
  createdByName?: string | null;
};

const statusLabel: Record<TaskAssignment["status"], string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
};

function dueDateLabel(value?: string | null) {
  if (!value) return "No due date";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? "No due date" : new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(date);
}

export default function MyTasksPage() {
  const work = useWorkSessions();
  const [tasks, setTasks] = useState<TaskAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [updating, setUpdating] = useState<number | null>(null);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await apiRequest("/tasks/mine");
      setTasks(result.tasks ?? []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Your tasks could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadTasks(); }, [loadTasks, retry]);

  async function updateStatus(task: TaskAssignment, status: TaskAssignment["status"]) {
    setUpdating(task.assignmentId);
    setError("");
    try {
      await apiRequest(`/tasks/assignments/${task.assignmentId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setTasks((current) => current.map((item) => item.assignmentId === task.assignmentId ? { ...item, status } : item));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Task status could not be updated.");
    } finally {
      setUpdating(null);
    }
  }

  return (
    <div className="my-tasks-page">
      <header className="my-tasks-heading"><div><p>MY WORKSPACE</p><h1>My Tasks</h1><span>Tasks assigned to you, with progress updated against your HRMS record.</span></div><Button variant="outline" onClick={() => setRetry((value) => value + 1)} disabled={loading}><RotateCw size={15}/> Refresh</Button></header>

      {error && <div className="my-tasks-error" role="alert"><CircleAlert size={17}/><span>{error}</span><Button variant="ghost" size="sm" onClick={() => setRetry((value) => value + 1)}>Retry</Button></div>}
      {work.error && <div className="my-tasks-error" role="alert"><CircleAlert size={17}/><span>{work.error}</span><Button variant="ghost" size="sm" onClick={work.retry}>Retry</Button></div>}
      {work.notice && <div className="my-tasks-notice" role="status">{work.notice}<button type="button" onClick={work.dismissNotice} aria-label="Dismiss work session notice">×</button></div>}

      <section className="my-task-time-grid" aria-label="Personal time tracking">
        <WorkTimer isWorking={work.isWorking} startAt={work.startAt} elapsed={work.currentDuration} loading={!work.loaded} onStart={work.startWork} onEnd={work.endWork}/>
        <WorkStats total={work.todayTotal} loading={!work.loaded}/>
      </section>

      <Card className="my-tasks-card">
        <CardHeader className="my-tasks-card-heading"><div><CardTitle>Assigned work</CardTitle><CardDescription>Your task list is loaded from your account.</CardDescription></div><Badge variant="subtle">{loading ? "Loading" : `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}`}</Badge></CardHeader>
        <CardContent className="my-tasks-list">
          {loading ? [0, 1, 2].map((item) => <Skeleton className="my-task-skeleton" key={item}/>) : tasks.length ? tasks.map((task) => (
            <article className="my-task-row" key={task.assignmentId}>
              {(() => { const details = readTaskDetails(task.description); return <>
              <span className={`my-task-status-icon${task.status === "done" ? " is-done" : ""}`} aria-hidden="true">{task.status === "done" ? <Check size={17}/> : <ListChecks size={17}/>}</span>
              <div className="my-task-copy"><div className="my-task-title-row"><h2>{details.projectName ? `${details.projectName} · ` : ""}{task.title}</h2><Badge variant={task.priority === "high" ? "destructive" : "subtle"}>{task.priority} priority</Badge></div>{details.description && <p>{details.description}</p>}{details.guidelines && <p><strong>Guidelines:</strong> {details.guidelines}</p>}<span><Clock3 size={13}/>Due {dueDateLabel(task.dueDate)}{task.createdByName ? ` · Assigned by ${task.createdByName}` : ""}</span></div>
              <div className="my-task-actions"><Badge variant={task.status === "done" ? "complete" : task.status === "in_progress" ? "active" : "subtle"}>{statusLabel[task.status]}</Badge>{task.status !== "done" && <Button size="sm" variant={task.status === "todo" ? "outline" : "start"} disabled={updating === task.assignmentId} onClick={() => void updateStatus(task, task.status === "todo" ? "in_progress" : "done")}>{updating === task.assignmentId ? "Saving…" : task.status === "todo" ? "Start task" : "Mark complete"}</Button>}</div>
              </>; })()}
            </article>
          )) : <div className="my-tasks-empty"><span><ListChecks size={22}/></span><strong>No tasks assigned</strong><p>Tasks assigned to your account will appear here.</p></div>}
        </CardContent>
      </Card>
    </div>
  );
}
