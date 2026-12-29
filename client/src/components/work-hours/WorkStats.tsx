import { Clock3 } from "lucide-react";
import { Card, CardContent } from "../ui/card";
import { Skeleton } from "../ui/skeleton";
import { formatDuration } from "../../hooks/useWorkSessions";

const items = [
  { key: "total", label: "Total working hours", hint: "Today, including your live session", icon: Clock3, tint: "teal" },
];

export default function WorkStats({ total, loading, unavailable = false }) {
  const values = { total: unavailable ? "—" : formatDuration(total) };
  return <div className="stats-grid">{items.map(({ key, label, hint, icon: Icon, tint }) => <Card className="stat-card" key={key}>
    <CardContent className="stat-content"><div className={`stat-icon stat-icon-${tint}`}><Icon size={19} /></div><span className="stat-period">TODAY</span>
      <p>{label}</p>{loading ? <Skeleton className="stat-skeleton" /> : <strong className={key === "sessions" ? "stat-number" : "stat-time"}>{values[key]}</strong>}
      <small>{unavailable ? "Attendance data unavailable" : hint}</small>
    </CardContent>
  </Card>)}</div>;
}
