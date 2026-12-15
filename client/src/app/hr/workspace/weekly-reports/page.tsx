"use client";

import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import WeeklyAnalytics from "@/components/work-hours/WeeklyAnalytics";
import { useWorkSessions } from "@/hooks/useWorkSessions";

export default function HrWeeklyReportsPage() {
  const work = useWorkSessions();

  return (
    <div className="hr-dashboard-page">
      <header className="hr-page-heading">
        <div><span className="hr-eyebrow">MY WORKSPACE</span><p>My Weekly Plan &amp; Reports</p></div>
      </header>
      {work.error && <div className="hr-data-errors" role="alert"><div><strong>Your weekly activity could not be loaded.</strong><span>{work.error}</span></div><Button variant="outline" size="sm" onClick={work.retry}><RotateCw size={13}/> Retry</Button></div>}
      <WeeklyAnalytics data={work.weekly} loading={!work.loaded}/>
    </div>
  );
}
