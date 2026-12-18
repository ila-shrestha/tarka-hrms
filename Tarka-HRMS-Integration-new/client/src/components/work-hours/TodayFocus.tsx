"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Circle, CircleCheck, ListChecks } from "lucide-react";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { readDailyWorkLog } from "../../features/daily-log/storage";
import type { TaskStatus } from "../../features/daily-log/types";

interface FocusTask {
  title: string;
  status: TaskStatus | "planned";
}

const statusLabels: Record<FocusTask["status"], string> = {
  planned: "Planned",
  "not-started": "Not started",
  "in-progress": "In progress",
  completed: "Completed",
  blocked: "Blocked",
};

function localDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function getFocusTasks(): FocusTask[] {
  const today = new Date();
  const todayKey = localDateKey(today);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const plan = readDailyWorkLog(localDateKey(yesterday))?.tomorrowPlan ?? "";
  const todayEntries = readDailyWorkLog(todayKey)?.entries ?? [];

  return plan
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^(?:[-*•]\s*|\d+[.)]\s*)/, "").trim())
    .filter(Boolean)
    .map((title) => {
      const match = todayEntries.find((entry) => entry.title.trim().toLocaleLowerCase() === title.toLocaleLowerCase());
      return { title, status: match?.taskStatus ?? "planned" };
    });
}

export default function TodayFocus() {
  const [tasks, setTasks] = useState<FocusTask[]>([]);

  useEffect(() => {
    setTasks(getFocusTasks());
  }, []);

  return (
    <Card className="today-focus-card">
      <CardHeader className="today-focus-header">
        <div>
          <span className="eyebrow today-focus-eyebrow">YOUR PLAN</span>
          <CardTitle>Today’s Focus</CardTitle>
          <p>Tasks carried over from yesterday’s plan</p>
        </div>
        <span className="today-focus-icon"><ListChecks size={20} aria-hidden="true" /></span>
      </CardHeader>
      <CardContent className="today-focus-content">
        {tasks.length ? (
          <ul className="today-focus-list">
            {tasks.map((task, index) => {
              const complete = task.status === "completed";
              return (
                <li className="today-focus-task" key={`${task.title}-${index}`}>
                  <span className={`focus-check ${complete ? "is-complete" : ""}`} aria-hidden="true">
                    {complete ? <CircleCheck size={19} /> : <Circle size={19} />}
                  </span>
                  <span className="focus-task-title">{task.title}</span>
                  <Badge variant={complete ? "complete" : task.status === "blocked" ? "destructive" : "subtle"}>{statusLabels[task.status]}</Badge>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="today-focus-empty">
            <span><ListChecks size={20} aria-hidden="true" /></span>
            <strong>No planned tasks for today</strong>
            <p>Items saved in yesterday’s plan will appear here.</p>
          </div>
        )}
        <Button asChild variant="ghost" className="today-focus-link">
          <Link href="/employee/daily-log">Open daily work log <ArrowRight size={15} /></Link>
        </Button>
      </CardContent>
    </Card>
  );
}
