"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { apiRequest } from "@/lib/api";
import { DataState, ManagerPage, Panel, dateTime } from "./ManagerUI";
import { useManagerData } from "./useManagerData";

type Notification = { id: number; title: string; message: string; isRead: boolean; createdAt: string };

export default function NotificationsPage() {
  const { data, loading, error, refresh } = useManagerData<{ notifications: Notification[] }>("/notifications");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function markRead(id?: number) {
    setBusy(true); setMessage("");
    try {
      await apiRequest(id ? `/notifications/${id}/read` : "/notifications/read-all", { method: "PATCH" });
      refresh();
    } catch (reason) { setMessage(reason instanceof Error ? reason.message : "Could not update notifications."); }
    finally { setBusy(false); }
  }
  return <ManagerPage title="Notifications">
    <Panel title="Your notifications">
      <div className="manager-actions"><Button variant="outline" size="sm" disabled={busy || !data?.notifications.some(n => !n.isRead)} onClick={() => void markRead()}>Mark all as read</Button></div>
      {message && <p role="alert">{message}</p>}
      <DataState loading={loading} error={error} retry={refresh} empty={!data?.notifications.length}>
        {data?.notifications.map(item => <div className="manager-record" key={item.id}><div><strong>{item.title}</strong><small>{item.message}</small><small>{dateTime(item.createdAt)}</small></div>
          {item.isRead ? <Badge variant="subtle">Read</Badge> : <Button size="sm" variant="outline" disabled={busy} onClick={() => void markRead(item.id)}>Mark read</Button>}
        </div>)}
      </DataState>
    </Panel>
  </ManagerPage>;
}