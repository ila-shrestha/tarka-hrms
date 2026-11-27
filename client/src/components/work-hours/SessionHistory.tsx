import { CalendarDays, CircleCheck, Clock3, PlayCircle } from "lucide-react";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Skeleton } from "../ui/skeleton";
import { formatDuration } from "../../hooks/useWorkSessions";

function formatTime(value) { return new Date(value).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
export default function SessionHistory({ sessions, active, startAt, elapsed, onStart, loading }) {
  const rows = [...sessions];
  return <Card id="session-history" className="panel-card history-card"><CardHeader className="panel-header"><div><CardTitle>Work session history</CardTitle><CardDescription>Your recorded focus time for today.</CardDescription></div><Badge variant="subtle"><CalendarDays size={14} /> Today</Badge></CardHeader>
    <CardContent className="history-content">{loading ? <div className="history-loading">{[0, 1, 2].map((item) => <Skeleton className="history-skeleton" key={item} />)}</div>
      : rows.length === 0 && !active ? <div className="empty-state"><span className="empty-icon"><Clock3 size={22} /></span><h3>No sessions recorded yet</h3><p>Start your first work session to build today’s activity log.</p><Button variant="start" onClick={onStart}><PlayCircle size={17} /> Start work</Button></div>
        : <ol className="session-list">{active && <li className="session-row session-active"><span className="session-marker session-marker-live"><span /></span><div className="session-copy"><strong>Current session</strong><span>Started at {formatTime(startAt)}</span></div><div className="session-end"><Badge variant="active"><span className="live-dot" /> In progress</Badge></div><strong className="session-duration">{formatDuration(elapsed)}</strong></li>}
          {rows.map((session, index) => <li className="session-row" key={session.id}><span className="session-marker"><CircleCheck size={17} /></span><div className="session-copy"><strong>Session {rows.length - index}</strong><span>{formatTime(session.startAt)} – {formatTime(session.endAt)}</span></div><div className="session-end"><span>{formatTime(session.endAt)}</span></div><strong className="session-duration">{formatDuration(session.durationSeconds)}</strong><Badge variant="complete"><CircleCheck size={12} /> Complete</Badge></li>)}
        </ol>}</CardContent></Card>;
}
