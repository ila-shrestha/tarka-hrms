"use client";

import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Settings = {
  hoursRuleMode: string; defaultTargetMinutes: number; weekStartDay: number;
  flexibleDayCutoffTime: string | null; workdayBoundary: string; defaultGraceMinutes: number;
  timezone: string; maxSessionMinutes: number; correctionWindowDays: number; onDutyPolicy: string;
};

const fields: { key: keyof Settings; label: string; kind?: "number" | "select"; options?: string[] }[] = [
  { key: "hoursRuleMode", label: "Hours rule mode", kind: "select", options: ["off", "informational", "required"] },
  { key: "defaultTargetMinutes", label: "Default target (minutes)", kind: "number" },
  { key: "weekStartDay", label: "Week start day (1–7)", kind: "number" },
  { key: "flexibleDayCutoffTime", label: "Flexible day cutoff (HH:mm)" },
  { key: "workdayBoundary", label: "Workday boundary (HH:mm)" },
  { key: "defaultGraceMinutes", label: "Default grace (minutes)", kind: "number" },
  { key: "timezone", label: "Timezone" },
  { key: "maxSessionMinutes", label: "Maximum session (minutes)", kind: "number" },
  { key: "correctionWindowDays", label: "Correction window (days)", kind: "number" },
  { key: "onDutyPolicy", label: "On-duty policy", kind: "select", options: ["exempt", "full_target"] },
];

export default function ProductiveTimeSettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [role, setRole] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const user = sessionStorage.getItem("user");
    if (user) { try { setRole(JSON.parse(user).role || ""); } catch { setError("Sign in again to view organization settings."); } }
    apiRequest("/organizations/productive-time-settings").then(result => setSettings(result.settings)).catch(reason => setError(reason.message || "Settings could not be loaded.")).finally(() => setLoading(false));
  }, []);
  async function save() {
    if (!settings) return;
    setError(""); setNotice("");
    try { const result = await apiRequest("/organizations/productive-time-settings", { method: "PUT", body: JSON.stringify(settings) }); setSettings(result.settings); setNotice("Productive-time settings saved."); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Settings could not be saved."); }
  }
  return <main className="hr-dashboard-page"><header className="hr-page-heading"><div><span className="hr-eyebrow">ORGANIZATION SETTINGS</span><p>Productive-time rules</p></div></header>
    <Card className="hr-card"><CardHeader><CardTitle>Hours and workday configuration</CardTitle></CardHeader><CardContent>
      {loading && <p>Loading organization settings…</p>}{error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
      {settings && <div className="manager-filters">{fields.map(field => <label key={field.key}>{field.label}{field.kind === "select" ? <select disabled={role !== "org_admin"} value={String(settings[field.key] ?? "")} onChange={event => setSettings({ ...settings, [field.key]: event.target.value })}>{field.options?.map(option => <option key={option} value={option}>{option}</option>)}</select> : <input disabled={role !== "org_admin"} type={field.kind === "number" ? "number" : "text"} value={settings[field.key] === null ? "" : String(settings[field.key])} onChange={event => setSettings({ ...settings, [field.key]: field.kind === "number" ? Number(event.target.value) : event.target.value || null })}/>}</label>)}</div>}
      {settings && role === "org_admin" && <Button onClick={() => void save()}>Save settings</Button>}
      {role && role !== "org_admin" && <p>View only. Only an Org Admin can change organization-wide settings.</p>}
    </CardContent></Card>
  </main>;
}
