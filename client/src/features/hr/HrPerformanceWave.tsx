"use client";

import { useMemo } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowUpRight } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { DepartmentRating, PerformanceReview } from "./types";

const palette = ["#159a83", "#3a9ca4", "#91bd5f", "#51786e", "#70bcb0"];

export default function HrPerformanceWave({ ratings, reviews, previewMode = false }: { ratings: DepartmentRating[]; reviews: PerformanceReview[]; previewMode?: boolean }) {
  const { chartData, departments, overall } = useMemo(() => {
    const names = [...new Set(ratings.map((item) => item.department || "Unassigned"))];
    const cycleIds = [...new Set(ratings.map((item) => item.cycleId))].sort((a, b) => a - b);
    const cycles = cycleIds.map((cycleId) => ratings.find((row) => row.cycleId === cycleId)?.cycleName || `Cycle ${cycleId}`);
    const points = cycleIds.map((cycleId, index) => {
      const rows = ratings.filter((row) => row.cycleId === cycleId);
      const values: Record<string, string | number | null> = { cycle: cycles[index] };
      for (const department of names) {
        values[department] = rows.find((row) => (row.department || "Unassigned") === department)?.averageRating ?? null;
      }
      return values;
    });
    const totalReviews = ratings.reduce((sum, row) => sum + Number(row.reviewCount || 0), 0);
    const weighted = ratings.reduce((sum, row) => sum + Number(row.averageRating || 0) * Number(row.reviewCount || 0), 0);
    return { chartData: points, departments: names, overall: totalReviews ? weighted / totalReviews : null };
  }, [ratings]);

  const completed = reviews.filter((review) => review.status === "acknowledged").length;
  const submitted = reviews.filter((review) => review.status === "submitted").length;
  const draft = reviews.filter((review) => review.status === "draft").length;
  const progress = reviews.length ? Math.round((completed / reviews.length) * 100) : 0;

  return (
    <Card id="performance" className="hr-card hr-performance-card">
      <CardHeader className="hr-section-header">
        <div><CardTitle>Performance overview</CardTitle><CardDescription>Organization ratings across review cycles, grouped by department.</CardDescription></div>
        <Badge variant="active" className="hr-live-badge"><span />{previewMode ? "Restricted preview" : "Live report"}</Badge>
      </CardHeader>
      <CardContent className="hr-performance-content">
        <div className="hr-wave-chart-wrap">
          {chartData.length ? <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 18, right: 8, left: -18, bottom: 0 }}>
              <defs>
                {departments.map((department, index) => <linearGradient key={department} id={`performance-wave-${index}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={palette[index % palette.length]} stopOpacity={0.34} /><stop offset="88%" stopColor={palette[index % palette.length]} stopOpacity={0.015} /></linearGradient>)}
              </defs>
              <CartesianGrid vertical={false} stroke="#e9efeb" strokeDasharray="3 6" />
              <XAxis dataKey="cycle" axisLine={false} tickLine={false} tick={{ fill: "#899691", fontSize: 11 }} dy={9} />
              <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} axisLine={false} tickLine={false} tick={{ fill: "#98a39d", fontSize: 10 }} />
              <Tooltip contentStyle={{ border: "1px solid #dfe9e3", borderRadius: 14, boxShadow: "0 14px 36px rgba(30,65,49,.12)", fontSize: 12 }} formatter={(value, name) => [value == null ? "No reviews" : `${Number(value).toFixed(1)} / 5`, name]} />
              {departments.map((department, index) => <Area key={department} type="natural" dataKey={department} stroke={palette[index % palette.length]} strokeWidth={2.4} fill={`url(#performance-wave-${index})`} connectNulls activeDot={{ r: 4, strokeWidth: 2, stroke: "#fff" }} isAnimationActive animationDuration={850} />)}
            </AreaChart>
          </ResponsiveContainer> : <div className="hr-chart-empty"><strong>{previewMode ? "Performance data unavailable" : "No performance data yet"}</strong><p>{previewMode ? "Sign in with an HR account to view organization ratings." : "Ratings appear here after reviews are submitted in a review cycle."}</p></div>}
        </div>
        <div className="hr-performance-aside">
          <div className="hr-score-block"><span>Weighted overall</span><strong>{overall === null ? "—" : overall.toFixed(1)}<small>{overall === null ? "" : " / 5"}</small></strong><span className="hr-score-note"><ArrowUpRight size={13} /> Based on recorded ratings</span></div>
          <div className="hr-department-legend"><span className="hr-eyebrow">DEPARTMENT SIGNAL</span>{departments.length ? departments.map((department, index) => <div className="hr-legend-row" key={department}><i style={{ backgroundColor: palette[index % palette.length] }} /><span>{department}</span><b>{ratings.filter((row) => (row.department || "Unassigned") === department).reduce((sum, row) => sum + row.reviewCount, 0)} reviews</b></div>) : <p className="hr-muted-copy">{previewMode ? "Performance data is restricted to HR accounts." : "No department ratings recorded yet."}</p>}</div>
          <div className="hr-review-progress"><div className="hr-review-progress-heading"><span>Review acknowledgement</span><strong>{reviews.length ? `${progress}%` : "—"}</strong></div>{!previewMode && <div className="hr-review-progress-track"><span style={{ width: `${progress}%` }} /></div>}<div className="hr-review-counts"><span>{previewMode ? "— acknowledged" : `${completed} acknowledged`}</span><span>{previewMode ? "— submitted" : `${submitted} submitted`}</span><span>{previewMode ? "— draft" : `${draft} draft`}</span></div></div>
        </div>
      </CardContent>
    </Card>
  );
}
