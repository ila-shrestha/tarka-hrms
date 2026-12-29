"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Circle, CircleCheck, ListChecks } from "lucide-react";
import Link from "next/link";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { apiRequest } from "../../lib/api";
import { readTaskDetails } from "../../lib/taskDetails";

type AssignedTask = {
  assignmentId: number; title: string; description?: string | null;
  dueDate?: string | null; status: string; createdByRole?: string;
};

function deadline(value?: string | null) {
  if (!value) return "No deadline";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? "No deadline" : date.toLocaleDateString();
}

export default function TodayFocus() {
  const [tasks, setTasks] = useState<AssignedTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await apiRequest("/tasks/mine");
      setTasks((response.tasks ?? []).filter((task: AssignedTask) => task.createdByRole === "manager"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Assigned tasks could not be loaded.");
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  return <Card className="today-focus-card">
    <CardHeader className="today-focus-header"><div><span className="eyebrow today-focus-eyebrow">YOUR PLAN</span><CardTitle>Today’s Focus</CardTitle><p>Tasks assigned to your account by your manager</p></div><span className="today-focus-icon"><ListChecks size={20} aria-hidden="true" /></span></CardHeader>
    <CardContent className="today-focus-content">
      {loading ? <p>Loading assigned tasks…</p> : error ? <div role="alert"><p>{error}</p><Button variant="outline" size="sm" onClick={() => void load()}>Retry</Button></div> : tasks.length ? <ul className="today-focus-list">{tasks.map(task => {
        const details = readTaskDetails(task.description); const expanded = open === task.assignmentId;
        return <li className="today-focus-task" key={task.assignmentId}>
          {task.status === "done" ? <CircleCheck size={19} aria-hidden="true" /> : <Circle size={19} aria-hidden="true" />}
          <div className="focus-task-title"><strong>{task.title}</strong><small>{details.projectName || "Project"} · Due {deadline(task.dueDate)}</small>{expanded && <div><p>{details.description || "No description provided."}</p><p><strong>Guidelines:</strong> {details.guidelines || "No additional guidelines."}</p></div>}</div>
          <Badge variant={task.status === "in_progress" ? "active" : "subtle"}>{task.status === "todo" ? "Pending" : task.status.replaceAll("_", " ")}</Badge>
          <Button variant="ghost" size="sm" onClick={() => setOpen(expanded ? null : task.assignmentId)}>{expanded ? "Close" : "View details"}</Button>
        </li>;
      })}</ul> : <div className="today-focus-empty"><span><CircleCheck size={20} aria-hidden="true" /></span><strong>No tasks assigned yet.</strong></div>}
      <Button asChild variant="ghost" className="today-focus-link"><Link href="/employee/tasks">Open assigned tasks <ArrowRight size={15} /></Link></Button>
    </CardContent>
  </Card>;
}
