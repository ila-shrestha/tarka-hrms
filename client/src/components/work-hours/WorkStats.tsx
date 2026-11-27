import { BriefcaseBusiness, Clock3, Timer } from "lucide-react";
import { Card, CardContent } from "../ui/card";
import { Skeleton } from "../ui/skeleton";
import { formatDuration } from "../../hooks/useWorkSessions";

const items = [
  { key: "total", label: "Total working hours", hint: "Today, including your live session", icon: Clock3, tint: "teal" },
  { key: "sessions", label: "Completed sessions", hint: "Finished work blocks today", icon: BriefcaseBusiness, tint: "lime" },
  { key: "current", label: "Current session", hint: "Elapsed since you started", icon: Timer, tint: "sand" },
];

export default function WorkStats({ total, completed, current, loading }) {
  const values = { total: formatDuration(total), sessions: String(completed), current: formatDuration(current) };
  return <div className="stats-grid">{items.map(({ key, label, hint, icon: Icon, tint }) => <Card className="stat-card" key={key}>
    <CardContent className="stat-content"><div className={`stat-icon stat-icon-${tint}`}><Icon size={19} /></div><span className="stat-period">TODAY</span>
      <p>{label}</p>{loading ? <Skeleton className="stat-skeleton" /> : <strong className={key === "sessions" ? "stat-number" : "stat-time"}>{values[key]}</strong>}
      <small>{hint}</small>
    </CardContent>
  </Card>)}</div>;
}
