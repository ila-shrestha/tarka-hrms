import { Activity, Clock3, ListChecks, Sparkles } from "lucide-react";
import { Badge } from "../../components/ui/badge";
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
  unallocatedSeconds: number;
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
  unallocatedSeconds,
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
          <div className="activity-heading-kicker">
            <Sparkles size={14} /> DAILY ACTIVITY
          </div>
          <CardTitle>Today at a glance</CardTitle>
          <CardDescription>
            {dateLabel} <span aria-hidden="true">·</span> time comes directly
            from F01
          </CardDescription>
        </div>
        <Badge variant="subtle" className="sync-badge">
          <Activity size={13} /> F01 synced
        </Badge>
      </CardHeader>
      <CardContent className="activity-overview-content">
        <div className="activity-rings">
          <ActivityRing
            label="Tracked"
            value={formatDuration(trackedSeconds)}
            detail="recorded from work sessions"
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
            <div><strong>{sessionCount}{active ? " + live" : ""}</strong><span>Recorded sessions</span></div>
          </div>
          <div className="activity-metric">
            <span className="metric-icon metric-icon-lime"><ListChecks size={17} /></span>
            <div><strong>{inProgressTaskCount} in progress</strong><span>{completedTaskCount} completed</span></div>
          </div>
          <div className="activity-unallocated">
            <span>Time not assigned to a task</span>
            <strong>{formatDuration(unallocatedSeconds)}</strong>
          </div>
          {blockedTaskCount > 0 && (
            <p className="activity-blocked">{blockedTaskCount} task{blockedTaskCount === 1 ? "" : "s"} marked blocked</p>
          )}
        </div>
      </CardContent>
      <p className="activity-source-note">
        <Clock3 size={13} /> Logged hours are read-only here. Attach a tracked
        session to a task below to describe how you spent the time.
      </p>
    </Card>
  );
}
