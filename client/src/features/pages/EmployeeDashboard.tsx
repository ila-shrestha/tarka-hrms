
"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, Check, ChevronRight } from "lucide-react";
import { useWorkSessions } from "../../hooks/useWorkSessions";
import { Button } from "../../components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "../../components/ui/dialog";
import WorkTimer from "../../components/work-hours/WorkTimer";
import WorkStats from "../../components/work-hours/WorkStats";
import SessionHistory from "../../components/work-hours/SessionHistory";
import WeeklyAnalytics from "../../components/work-hours/WeeklyAnalytics";
import DashboardSummary from "../../components/work-hours/DashboardSummary";
import TodayFocus from "../../components/work-hours/TodayFocus";

function DashboardSkeleton() {
  return (
    <div className="dashboard-skeleton" aria-label="Loading work dashboard">
      <div className="skeleton-summary">
        {[0, 1, 2, 3].map((item) => (
          <div className="skeleton-stat" key={item} />
        ))}
      </div>

      <div className="skeleton-panels">
        <div />
        <div />
      </div>

      <div className="skeleton-stats">
        <div className="skeleton-stat" />
      </div>

      <div className="skeleton-panels">
        <div />
        <div />
      </div>
    </div>
  );
}

function EmployeeDashboard({ employee, workspaceLabel = "Employee workspace" }) {
  const work = useWorkSessions();
  const [dialogOpen, setDialogOpen] = useState(false);

  // Get the logged-in employee's first name dynamically.
  const firstName =
    employee?.name?.trim().split(/\s+/)[0] || "there";

  // Set greeting according to the current local time.
  const hour = new Date().getHours();

  const greeting =
    hour < 12
      ? "Good morning"
      : hour < 17
        ? "Good afternoon"
        : "Good evening";

  const todayLabel = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date());

  const endWork = () => {
    work.endWork();
    setDialogOpen(true);
  };

  return (
    <div className="work-hours-page">
      <header className="work-page-heading">
        <div>
          <div className="date-kicker">
            {todayLabel}
            <span className="heading-separator">/</span>
            My workspace
          </div>

          <h1>
            {greeting}, {firstName}
            <span className="heading-period">.</span>
          </h1>

          <p>
            Stay present, track your time, and make your workday count.
          </p>
        </div>

        <div className="workspace-chip">
          <span />
          {workspaceLabel}
        </div>
      </header>

      {!work.loaded ? (
        <DashboardSkeleton />
      ) : (
        <>
          <AnimatePresence>
            {work.error && (
              <motion.div
                className="work-error"
                role="alert"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
              >
                <AlertCircle size={17} />
                <span>{work.error}</span>
                <Button variant="ghost" onClick={work.retry}>
                  Retry
                </Button>
              </motion.div>
            )}
          </AnimatePresence>

          <DashboardSummary work={work} />

          <section
            id="overview"
            className="work-overview-grid dashboard-focus-grid"
            aria-label="Daily work overview"
          >
            <div className="dashboard-focus-main">
              <TodayFocus />
            </div>

            <div className="dashboard-focus-side">
              <WorkTimer
                isWorking={work.isWorking}
                isOnBreak={work.isOnBreak}
                startAt={work.startAt}
                elapsed={work.currentDuration}
                loading={!work.loaded}
                onStart={work.startWork}
                onEnd={endWork}
                onStartBreak={work.startBreak}
                onEndBreak={work.endBreak}
              />

              <div className="manager-summary-list" aria-label="Productive time">
                <div><span>Productive time completed</span><strong>{work.error ? "Unavailable" : `${(work.todayTotal / 3600).toFixed(2)} h`}</strong></div>
                <div><span>Required target</span><strong>{work.settings ? `${Math.floor(work.settings.defaultTargetMinutes / 60)}h ${work.settings.defaultTargetMinutes % 60}m` : "Unavailable"}</strong></div>
                <div><span>Remaining to target</span><strong>{work.settings && !work.error ? `${Math.floor(Math.max(0, work.settings.defaultTargetMinutes - work.todayTotal / 60) / 60)}h ${Math.floor(Math.max(0, work.settings.defaultTargetMinutes - work.todayTotal / 60) % 60)}m` : "Unavailable"}</strong></div>
                <div><span>Workday status</span><strong>Unavailable from personal attendance API</strong></div>
                {work.isOnBreak && <div><span>Break started</span><strong>{work.breakStartedAt ? new Date(work.breakStartedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "Active"}</strong></div>}
              </div>

              <div
                className="dashboard-hours-area"
                aria-label="Working hours summary"
              >
                <WorkStats
                  total={work.todayTotal}
                  loading={!work.loaded}
                  unavailable={Boolean(work.error)}
                />
              </div>
            </div>
          </section>

          <section
            className="work-detail-grid dashboard-activity-grid"
            aria-label="Work activity details"
          >
            <SessionHistory
              sessions={work.sessions}
              active={work.isWorking}
              startAt={work.startAt}
              elapsed={work.currentDuration}
              onStart={work.startWork}
              loading={!work.loaded}
            />

            <WeeklyAnalytics data={work.weekly} loading={!work.loaded} />          </section>
        </>
      )}

      <Dialog
        open={dialogOpen && Boolean(work.notice)}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) work.dismissNotice();
        }}
      >
        <DialogContent className="completion-dialog">
          <div className="completion-icon">
            <Check size={24} />
          </div>

          <DialogTitle>Session complete</DialogTitle>

          <DialogDescription>
            {work.notice}
          </DialogDescription>

          <p>
            Your recorded time has been added to today’s total and session
            history.
          </p>

          <Button
            variant="start"
            onClick={() => {
              setDialogOpen(false);
              work.dismissNotice();
            }}
          >
            Done <ChevronRight size={16} />
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default EmployeeDashboard;
