"use client";

import type { ReactNode } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function ManagerPage({ title, children }: { title: string; children: ReactNode }) {
  return <div className="hr-dashboard-page">
    <header className="hr-page-heading"><div><span className="hr-eyebrow">MANAGER WORKSPACE</span><p>{title}</p></div></header>
    {children}
  </div>;
}

export function Panel({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return <Card className="hr-card"><CardHeader className="hr-section-header"><div><CardTitle>{title}</CardTitle>{description && <CardDescription>{description}</CardDescription>}</div></CardHeader><CardContent className="manager-panel-content">{children}</CardContent></Card>;
}

export function DataState({ loading, error, retry, empty, children }: { loading: boolean; error: string; retry: () => void; empty?: boolean; children: ReactNode }) {
  if (loading) return <div className="manager-state" aria-label="Loading"><Skeleton className="manager-skeleton"/><Skeleton className="manager-skeleton"/></div>;
  if (error) return <div className="manager-state" role="alert"><AlertCircle size={16}/><span>{error}</span><Button variant="outline" size="sm" onClick={retry}><RefreshCw size={13}/> Retry</Button></div>;
  if (empty) return <p className="manager-empty">No records found for this view.</p>;
  return <>{children}</>;
}

export function dateText(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}
export function dateTime(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}
export function label(value: string) { return value.replaceAll("_", " "); }