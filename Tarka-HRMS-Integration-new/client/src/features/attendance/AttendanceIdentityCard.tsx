import {
  ArrowRight,
  Coffee,
  LogIn,
  LogOut,
  Pause,
  Play,
  Sparkles,
} from "lucide-react";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../../components/ui/card";
import type {
  AttendanceStatus,
  AttendanceSummaryItem,
} from "./types";

interface AttendanceIdentityCardProps {
  employeeName: string;
  photoUrl?: string | null;
  status: AttendanceStatus;
  checkInAt: string | null;
  checkOutAt: string | null;
  summary: AttendanceSummaryItem[];
  busy: boolean;
  onCheckIn: () => void;
  onStartBreak: () => void;
  onEndBreak: () => void;
  onCheckOut: () => void;
}

const statusCopy: Record<AttendanceStatus, { label: string; heading: string; message: string }> = {
  "not-checked-in": {
    label: "Not checked in",
    heading: "Good to see you",
    message: "When you’re ready, check in to mark the start of your day.",
  },
  working: {
    label: "Working",
    heading: "You’re checked in",
    message: "Your attendance is active. Take a break or check out when you’re done.",
  },
  "on-break": {
    label: "On break",
    heading: "Enjoy your break",
    message: "Your break is recorded. End it when you’re ready to return.",
  },
  "checked-out": {
    label: "Checked out",
    heading: "Day complete",
    message: "Your attendance for today has been recorded.",
  },
};

function formatTimestamp(value: string | null) {
  if (!value) return "—";
  const timestamp = new Date(value);
  if (Number.isNaN(timestamp.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  }).format(timestamp);
}

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function currentDate() {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date());
}

export default function AttendanceIdentityCard({
  employeeName,
  photoUrl,
  status,
  checkInAt,
  checkOutAt,
  summary,
  busy,
  onCheckIn,
  onStartBreak,
  onEndBreak,
  onCheckOut,
}: AttendanceIdentityCardProps) {
  const copy = statusCopy[status];

  return (
    <Card className={`attendance-identity-card attendance-${status}`}>
      <CardHeader className="attendance-card-heading">
        <div className="attendance-date"><Sparkles size={16} /> {currentDate()}</div>
        <Badge variant={status === "working" ? "active" : status === "checked-out" ? "complete" : "subtle"}>
          <span className="presence-dot" aria-hidden="true" /> {copy.label}
        </Badge>
      </CardHeader>
      <CardContent className="attendance-identity-content">
        <div className="attendance-person-row">
          {photoUrl ? (
            // The image URL comes from the employee profile when one is available.
            // eslint-disable-next-line @next/next/no-img-element
            <img className="attendance-avatar" src={photoUrl} alt="" />
          ) : (
            <div className="attendance-avatar attendance-initials" aria-hidden="true">
              {initials(employeeName)}
            </div>
          )}
          <div className="attendance-person-copy">
            <span>EMPLOYEE ATTENDANCE</span>
            <h1>{employeeName}</h1>
          </div>
        </div>

        <div className="attendance-state-copy" aria-live="polite">
          <h2>{copy.heading}</h2>
          <p>{copy.message}</p>
        </div>

        <div className="attendance-stamps">
          <div>
            <span>Check in</span>
            <strong>{formatTimestamp(checkInAt)}</strong>
          </div>
          {status === "checked-out" && (
            <div>
              <span>Check out</span>
              <strong>{formatTimestamp(checkOutAt)}</strong>
            </div>
          )}
          {summary.map((item) => (
            <div key={item.label}>
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </div>
          ))}
        </div>

        <div className="attendance-actions">
          {status === "not-checked-in" && (
            <Button variant="start" size="lg" onClick={onCheckIn} disabled={busy}>
              <LogIn size={18} /> Check in <ArrowRight size={16} />
            </Button>
          )}
          {status === "working" && (
            <>
              <Button variant="outline" size="lg" onClick={onStartBreak} disabled={busy}>
                <Coffee size={18} /> Start break
              </Button>
              <Button variant="end" size="lg" onClick={onCheckOut} disabled={busy}>
                <LogOut size={18} /> Check out
              </Button>
            </>
          )}
          {status === "on-break" && (
            <Button variant="start" size="lg" onClick={onEndBreak} disabled={busy}>
              <Play size={18} /> End break
            </Button>
          )}
          {status === "checked-out" && (
            <div className="attendance-complete-note"><Pause size={17} /> You’re all set for today</div>
          )}
          {busy && <span className="attendance-action-note">Updating attendance…</span>}
        </div>
      </CardContent>
    </Card>
  );
}
