
"use client";

import { AlertCircle, Check, RotateCw } from "lucide-react";
import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
import { Skeleton } from "../../components/ui/skeleton";
import { useEmployeeProfile } from "../../contexts/EmployeeProfileContext";
import AttendanceHistory from "../attendance/AttendanceHistory";
import AttendanceIdentityCard from "../attendance/AttendanceIdentityCard";
import { useAttendance } from "../attendance/useAttendance";

export default function AttendancePage() {
  const attendance = useAttendance();
  const { employee } = useEmployeeProfile();

  return (
    <main className="attendance-page">
      <header className="attendance-page-heading">
        <div>
          <span className="attendance-page-kicker">EMPLOYEE SPACE</span>
          <h1>Attendance</h1>
          <p>Check in, take a break, and wrap up your day.</p>
        </div>
      </header>

      {attendance.error && (
        <div className="attendance-message attendance-error" role="alert">
          <AlertCircle size={18} />
          <span>{attendance.error}</span>
          <Button variant="ghost" onClick={() => void attendance.retry()}>
            <RotateCw size={15} /> Retry
          </Button>
        </div>
      )}

      {attendance.notice && (
        <div className="attendance-message attendance-success" role="status">
          <Check size={17} /> {attendance.notice}
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={attendance.dismissMessages}
          >
            ×
          </button>
        </div>
      )}

      {attendance.loading ? (
        <Card
          className="attendance-identity-card attendance-loading-card"
          aria-label="Loading attendance"
        >
          <CardContent>
            <Skeleton className="attendance-skeleton-line" />
            <Skeleton className="attendance-skeleton-hero" />
            <Skeleton className="attendance-skeleton-line short" />
          </CardContent>
        </Card>
      ) : attendance.state ? (
        <AttendanceIdentityCard
          employeeName={employee.name}
          status={attendance.state.status}
          checkInAt={attendance.state.checkInAt}
          checkOutAt={attendance.state.checkOutAt}
          summary={attendance.state.summary}
          busy={attendance.busy}
          onCheckIn={() => void attendance.runAction("checkIn")}
          onStartBreak={() => void attendance.runAction("startBreak")}
          onEndBreak={() => void attendance.runAction("endBreak")}
          onCheckOut={() => void attendance.runAction("checkOut")}
        />
      ) : null}

      {attendance.historyError && (
        <div className="attendance-message attendance-error" role="alert">
          <AlertCircle size={18} />
          <span>{attendance.historyError}</span>
          <Button variant="ghost" onClick={() => void attendance.retry()}>
            Retry
          </Button>
        </div>
      )}

      <AttendanceHistory
        records={attendance.history}
        loading={attendance.historyLoading}
      />
    </main>
  );
}
