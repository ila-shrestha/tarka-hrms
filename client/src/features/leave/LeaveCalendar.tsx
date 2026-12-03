import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "../../components/ui/button";
import { Skeleton } from "../../components/ui/skeleton";
import type { LeaveRequest } from "./types";

interface LeaveCalendarProps {
  requests: LeaveRequest[];
  loading: boolean;
}

const weekdayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function statusClass(status: string) {
  const normalized = status.toLowerCase();
  if (normalized.includes("approved")) return "leave-event-approved";
  if (normalized.includes("pending")) return "leave-event-pending";
  if (normalized.includes("rejected")) return "leave-event-rejected";
  return "leave-event-other";
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" })
    .format(new Date(`${value}T12:00:00`));
}

function isVisibleOnCalendar(request: LeaveRequest) {
  return request.status.toLowerCase() !== "cancelled";
}

export default function LeaveCalendar({ requests, loading }: LeaveCalendarProps) {
  const [month, setMonth] = useState(() => {
    const date = new Date();
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()));

  const calendarDays = useMemo(() => {
    const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = firstDay.getDay();
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const cells: Array<string | null> = Array.from({ length: offset }, () => null);
    for (let day = 1; day <= count; day += 1) {
      cells.push(dateKey(new Date(month.getFullYear(), month.getMonth(), day)));
    }
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [month]);

  const visibleRequests = requests.filter(isVisibleOnCalendar);
  const selectedRequests = visibleRequests.filter(
    (request) => request.startDate <= selectedDate && request.endDate >= selectedDate,
  );
  const monthLabel = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(month);

  function moveMonth(amount: number) {
    const nextMonth = new Date(month.getFullYear(), month.getMonth() + amount, 1);
    setMonth(nextMonth);
    setSelectedDate(dateKey(nextMonth));
  }

  return (
    <section className="leave-calendar-section" aria-labelledby="leave-calendar-title">
      <div className="leave-section-heading">
        <div>
          <span className="leave-eyebrow">PLAN AHEAD</span>
          <h2 id="leave-calendar-title">Leave calendar</h2>
        </div>
        <div className="leave-calendar-navigation">
          <Button variant="ghost" size="icon" aria-label="Previous month" onClick={() => moveMonth(-1)}>
            <ChevronLeft size={18} />
          </Button>
          <strong>{monthLabel}</strong>
          <Button variant="ghost" size="icon" aria-label="Next month" onClick={() => moveMonth(1)}>
            <ChevronRight size={18} />
          </Button>
        </div>
      </div>

      {loading ? (
        <Skeleton className="leave-calendar-skeleton" />
      ) : <div className="leave-calendar-grid" role="grid" aria-label={monthLabel}>
        {weekdayLabels.map((day) => <div className="leave-weekday" role="columnheader" key={day}>{day}</div>)}
        {calendarDays.map((day, index) => {
          if (!day) return <div className="leave-day-blank" role="gridcell" aria-hidden="true" key={`blank-${index}`} />;
          const dateRequests = visibleRequests.filter(
            (request) => request.startDate <= day && request.endDate >= day,
          );
          const today = day === dateKey(new Date());
          const selected = day === selectedDate;
          const ariaDetails = dateRequests.map((request) => `${request.leaveTypeName}, ${request.status}`).join("; ");
          return (
            <div className="leave-calendar-cell" role="gridcell" key={day}>
              <button
                type="button"
                className={`leave-day-button${today ? " is-today" : ""}${selected ? " is-selected" : ""}${dateRequests.length ? " has-leave" : ""}`}
                aria-label={`${formatDate(day)}${ariaDetails ? `, ${ariaDetails}` : ""}`}
                aria-pressed={selected}
                onClick={() => setSelectedDate(day)}
              >
                <span>{Number(day.slice(-2))}</span>
                {dateRequests.length > 0 && (
                  <span className="leave-day-indicators" aria-hidden="true">
                    {dateRequests.slice(0, 3).map((request) => (
                      <i className={statusClass(request.status)} key={request.id} />
                    ))}
                  </span>
                )}
              </button>
            </div>
          );
        })}
      </div>}

      <div className="leave-calendar-legend" aria-label="Leave status legend">
        <span><i className="leave-event-approved" /> Approved</span>
        <span><i className="leave-event-pending" /> Pending</span>
        <span><i className="leave-event-rejected" /> Rejected</span>
      </div>

      {!loading && <div className="leave-selected-date" aria-live="polite">
        <div className="leave-selected-date-heading"><CalendarDays size={17} /><h3>{formatDate(selectedDate)}</h3></div>
        {selectedRequests.length === 0 ? (
          <p>No leave requests for this date.</p>
        ) : (
          <div className="leave-selected-records">
            {selectedRequests.map((request) => (
              <article key={request.id} className="leave-selected-record">
                <span className={`leave-status-dot ${statusClass(request.status)}`} />
                <div><strong>{request.leaveTypeName}</strong><span>{request.status} · {request.startDate === request.endDate ? "One day" : `${request.startDate} – ${request.endDate}`}</span></div>
              </article>
            ))}
          </div>
        )}
      </div>}
    </section>
  );
}
