import { CalendarDays, Clock3, RotateCcw } from "lucide-react";
import { Button } from "../../components/ui/button";
import { Skeleton } from "../../components/ui/skeleton";
import type { LeaveRequest } from "./types";

interface LeaveHistoryProps {
  requests: LeaveRequest[];
  loading: boolean;
  cancellingId: string | null;
  onCancel: (requestId: string) => void;
}

function formatDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(date);
}

function formatSubmittedAt(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
}

function statusClass(status: string) {
  const normalized = status.toLowerCase();
  if (normalized.includes("approved")) return "leave-status-approved";
  if (normalized.includes("pending")) return "leave-status-pending";
  if (normalized.includes("rejected")) return "leave-status-rejected";
  if (normalized.includes("cancelled")) return "leave-status-cancelled";
  return "leave-status-other";
}

export default function LeaveHistory({ requests, loading, cancellingId, onCancel }: LeaveHistoryProps) {
  return (
    <section className="leave-history" aria-labelledby="leave-history-title">
      <div className="leave-section-heading">
        <div>
          <span className="leave-eyebrow">YOUR REQUESTS</span>
          <h2 id="leave-history-title">Application history</h2>
        </div>
        <span className="leave-history-count">{requests.length}</span>
      </div>

      {loading ? (
        <div className="leave-history-loading" aria-label="Loading leave history">
          {[0, 1].map((item) => <Skeleton className="leave-history-skeleton" key={item} />)}
        </div>
      ) : requests.length === 0 ? (
        <div className="leave-empty-history">
          <CalendarDays size={23} />
          <h3>No applications yet</h3>
          <p>Your leave requests will appear here after you submit one.</p>
        </div>
      ) : (
        <div className="leave-request-list">
          {requests.map((request) => (
            <article className="leave-request-row" key={request.id}>
              <span className={`leave-request-status-mark ${statusClass(request.status)}`} aria-hidden="true" />
              <div className="leave-request-copy">
                <div className="leave-request-heading">
                  <h3>{request.leaveTypeName}</h3>
                  <span className={`leave-status-pill ${statusClass(request.status)}`}>{request.status}</span>
                </div>
                <p className="leave-request-dates">{formatDate(request.startDate)}{request.endDate !== request.startDate ? ` – ${formatDate(request.endDate)}` : ""}{request.days !== null ? ` · ${request.days} ${request.days === 1 ? "day" : "days"}` : ""}</p>
                <p className="leave-request-reason">{request.reason}</p>
                {formatSubmittedAt(request.submittedAt) && (
                  <span className="leave-request-submitted"><Clock3 size={13} /> Submitted {formatSubmittedAt(request.submittedAt)}</span>
                )}
              </div>
              {request.canCancel && (
                <Button
                  variant="ghost"
                  className="leave-cancel-button"
                  disabled={cancellingId !== null}
                  onClick={() => onCancel(request.id)}
                >
                  <RotateCcw size={15} /> {cancellingId === request.id ? "Cancelling…" : "Cancel"}
                </Button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
