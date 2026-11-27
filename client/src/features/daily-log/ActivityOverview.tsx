import { Clock3, ListChecks } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui/card";
import { formatDuration } from "../../hooks/useWorkSessions";
import ActivityRing from "./ActivityRing";

interface ActivityOverviewProps {
  dateLabel: string;
  trackedSeconds: number;
  sessionCount: number;
  active: boolean;
  taskCount: number;
  completedTaskCount: number;
  inProgressTaskCount: number;
  blockedTaskCount: number;
}

export default function ActivityOverview({
  dateLabel,
  trackedSeconds,
  sessionCount,
  active,
  taskCount,
  completedTaskCount,
  inProgressTaskCount,
  blockedTaskCount,
}: ActivityOverviewProps) {
  const completion = taskCount ? completedTaskCount / taskCount : 0;

  return (
    <Card className="activity-overview-card">
      <CardHeader className="activity-overview-header">
        <div>
          <CardTitle>Today at a glance</CardTitle>
          <CardDescription>{dateLabel}</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="activity-overview-content">
        <div className="activity-rings">
          <ActivityRing
            label="Hours today"
            value={formatDuration(trackedSeconds)}
            detail="total recorded work time"
            progress={trackedSeconds / (8 * 60 * 60)}
            color="#31a898"
          />
          <ActivityRing
            label="Tasks done"
            value={`${completedTaskCount}/${taskCount}`}
            detail={`${Math.round(completion * 100)}% of listed tasks`}
            progress={completion}
            color="#f0a15f"
          />
        </div>
        <div className="activity-metrics">
          <div className="activity-metric">
            <span className="metric-icon metric-icon-teal"><Clock3 size={17} /></span>
            <div><strong>{sessionCount}{active ? " + live" : ""}</strong><span>Sessions today</span></div>
          </div>
          <div className="activity-metric">
            <span className="metric-icon metric-icon-lime"><ListChecks size={17} /></span>
            <div><strong>{inProgressTaskCount} in progress</strong><span>{completedTaskCount} completed</span></div>
          </div>
          {blockedTaskCount > 0 && (
            <p className="activity-blocked">{blockedTaskCount} task{blockedTaskCount === 1 ? "" : "s"} marked blocked</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
