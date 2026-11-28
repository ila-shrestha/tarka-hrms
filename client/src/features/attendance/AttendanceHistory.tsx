import { CalendarDays, Clock3, Coffee } from "lucide-react";
import { Badge } from "../../components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Skeleton } from "../../components/ui/skeleton";
import type { AttendanceHistoryRecord } from "./types";

interface AttendanceHistoryProps {
  records: AttendanceHistoryRecord[];
  loading: boolean;
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function formatTimestamp(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

function statusVariant(status: string) {
  const normalized = status.toLowerCase();
  if (normalized.includes("complete") || normalized.includes("present")) return "complete" as const;
  if (normalized.includes("working") || normalized.includes("active")) return "active" as const;
  return "subtle" as const;
}

export default function AttendanceHistory({ records, loading }: AttendanceHistoryProps) {
  return (
    <Card className="attendance-history-card">
      <CardHeader className="attendance-history-heading">
        <div>
          <span className="attendance-section-kicker">YOUR RECORD</span>
          <CardTitle>Attendance history</CardTitle>
        </div>
        <CalendarDays size={19} aria-hidden="true" />
      </CardHeader>
      <CardContent className="attendance-history-content">
        {loading ? (
          <div className="attendance-history-skeletons" aria-label="Loading attendance history">
            {[0, 1, 2].map((item) => <Skeleton key={item} className="attendance-history-skeleton" />)}
          </div>
        ) : records.length === 0 ? (
          <div className="attendance-history-empty">
            <CalendarDays size={24} />
            <h3>No attendance history yet</h3>
            <p>Your completed attendance records will appear here.</p>
          </div>
        ) : (
          <div className="attendance-history-list">
            {records.map((record) => (
              <article className="attendance-history-row" key={record.id}>
                <div className="history-date">
                  <span>{formatDate(record.date)}</span>
                  <Badge variant={statusVariant(record.status)}>{record.status}</Badge>
                </div>
                <div className="history-stamps">
                  <div><span>Check in</span><strong>{formatTimestamp(record.checkInAt)}</strong></div>
                  <div><span>Check out</span><strong>{formatTimestamp(record.checkOutAt)}</strong></div>
                  {record.duration && (
                    <div><span>Duration</span><strong>{record.duration}</strong></div>
                  )}
                </div>
                {record.breaks.length > 0 && (
                  <div className="history-breaks">
                    {record.breaks.map((breakRecord, index) => (
                      <span key={`${record.id}-break-${breakRecord.startedAt}-${index}`}>
                        <Coffee size={14} />
                        {formatTimestamp(breakRecord.startedAt)} – {formatTimestamp(breakRecord.endedAt)}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
