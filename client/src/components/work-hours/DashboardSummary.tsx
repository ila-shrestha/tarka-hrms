import { useEffect, useState } from "react";
import { CheckCircle2, Clock3, Layers3, Timer } from "lucide-react";
import { Card, CardContent } from "../ui/card";
import { Skeleton } from "../ui/skeleton";
import { formatDuration, type useWorkSessions } from "../../hooks/useWorkSessions";
import { readDailyWorkLog } from "../../features/daily-log/storage";

type WorkSessionState = ReturnType<typeof useWorkSessions>;

interface DashboardSummaryProps {
  work: WorkSessionState;
}

function todayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export default function DashboardSummary({ work }: DashboardSummaryProps) {
  const [tasksCompleted, setTasksCompleted] = useState<number | null>(null);

  useEffect(() => {
    const todayLog = readDailyWorkLog(todayKey());
    setTasksCompleted(todayLog?.entries.filter((entry) => entry.taskStatus === "completed").length ?? 0);
  }, []);

  const sessionsToday = work.completedCount + (work.isWorking ? 1 : 0);
  const items = [
    { label: "Tasks completed", value: tasksCompleted === null ? "—" : String(tasksCompleted), detail: "From today’s work log", icon: CheckCircle2, tone: "mint" },
    { label: "Logged hours", value: work.error ? "—" : formatDuration(work.todayTotal), detail: work.error ? "Attendance unavailable" : "Total recorded today", icon: Clock3, tone: "turquoise" },
    { label: "Current session", value: work.error ? "—" : work.isWorking ? formatDuration(work.currentDuration) : "—", detail: work.error ? "Attendance unavailable" : work.isWorking ? "In progress" : "Not started", icon: Timer, tone: "lime" },
    { label: "Number of sessions", value: work.error ? "—" : String(sessionsToday), detail: work.error ? "Attendance unavailable" : "Today", icon: Layers3, tone: "sand" },
  ];

  return (
    <section className="dashboard-summary-grid" aria-label="Today at a glance">
      {items.map(({ label, value, detail, icon: Icon, tone }) => (
        <Card className="dashboard-summary-card" key={label}>
          <CardContent className="dashboard-summary-content">
            <span className={`dashboard-summary-icon tone-${tone}`}><Icon size={17} aria-hidden="true" /></span>
            <div className="dashboard-summary-copy">
              <span>{label}</span>
              {label === "Tasks completed" && tasksCompleted === null ? <Skeleton className="dashboard-summary-skeleton" /> : <strong>{value}</strong>}
              <small>{detail}</small>
            </div>
          </CardContent>
        </Card>
      ))}
    </section>
  );
}
