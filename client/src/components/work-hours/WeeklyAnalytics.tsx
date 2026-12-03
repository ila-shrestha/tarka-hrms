import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Skeleton } from "../ui/skeleton";

function HoursTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number }>; label?: string }) {
  if (!active || !payload?.length) return null;
  return <div className="chart-tooltip"><strong>{label}</strong><span>{payload[0].value.toFixed(1)} hours</span></div>;
}

export default function WeeklyAnalytics({ data, loading }) {
  return <Card id="weekly-analytics" className="panel-card analytics-card"><CardHeader className="panel-header"><div><CardTitle>Weekly activity</CardTitle><CardDescription>Recorded hours over the last seven days.</CardDescription></div><span className="chart-legend"><i /> Hours worked</span></CardHeader><CardContent className="chart-content">
    {loading ? <Skeleton className="chart-skeleton" /> : <><ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{ top: 10, right: 6, left: -18, bottom: 0 }} barCategoryGap="34%">
      <CartesianGrid vertical={false} stroke="#e8eeeb" strokeDasharray="3 4" />
      <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#788781", fontSize: 12 }} dy={10} />
      <YAxis axisLine={false} tickLine={false} tick={{ fill: "#788781", fontSize: 11 }} tickFormatter={(value) => `${value}h`} domain={[0, (max) => Math.max(4, Math.ceil(max / 2) * 2)]} />
      <Tooltip content={<HoursTooltip />} cursor={{ fill: "#ecf4f0" }} />
      <Bar dataKey="hours" radius={[7, 7, 2, 2]} maxBarSize={36} fill="#40b7a5" shape={(props) => <rect x={props.x} y={props.y} width={props.width} height={props.height} rx={7} ry={7} fill={(props as typeof props & { payload?: { today?: boolean } }).payload?.today ? "#c3e856" : "#40b7a5"} />} />
    </BarChart></ResponsiveContainer><p className="chart-footnote">Based on your recorded sessions. No demo data included.</p></>}
  </CardContent></Card>;
}
