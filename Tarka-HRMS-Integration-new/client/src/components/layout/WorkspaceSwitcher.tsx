"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Check, Circle, Shield, UserRound, UsersRound } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

type WorkspaceRole = "employee" | "hr_admin" | "manager";
type StoredUser = { role?: string };

const workspaceInfo: Record<WorkspaceRole, { label: string; path: string; className: string; Icon: typeof UserRound }> = {
  employee: { label: "Employee", path: "/employee/dashboard", className: "workspace-switcher--employee", Icon: UserRound },
  hr_admin: { label: "HR", path: "/hr/dashboard", className: "workspace-switcher--hr", Icon: Shield },
  manager: { label: "Manager", path: "/manager/dashboard", className: "workspace-switcher--manager", Icon: UsersRound },
};
const workspaceRoles: WorkspaceRole[] = ["employee", "hr_admin", "manager"];

const isRole = (role: string): role is WorkspaceRole => role in workspaceInfo;

export default function WorkspaceSwitcher() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<StoredUser | null>(null);
  const [open, setOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("user");
      setUser(raw ? JSON.parse(raw) as StoredUser : null);
      setPreviewMode(new URLSearchParams(window.location.search).get("preview") === "1");
    } catch {
      setUser(null);
    }
  }, []);

  const activeRole: WorkspaceRole = pathname.startsWith("/hr")
    ? "hr_admin"
    : pathname.startsWith("/manager")
      ? "manager"
      : "employee";
  const assignedRoles = useMemo(() => {
    return user?.role && isRole(user.role) ? [user.role] : [];
  }, [user]);
  const active = workspaceInfo[activeRole];
  const activeLabel = activeRole === "hr_admin" && previewMode && user?.role !== "hr_admin" ? "HR preview" : active.label;

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="workspace-switcher-wrap">
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className={cn("workspace-switcher-chip", active.className)}
          aria-label={`Current workspace: ${activeLabel}. Change workspace`}
          aria-expanded={open}
        >
          <span className="workspace-switcher-pulse" aria-hidden="true" />
          <span>{activeLabel}</span>
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="workspace-switcher-content">
        <div className="workspace-switcher-menu" role="listbox" aria-label="Assigned workspaces">
          {workspaceRoles.map((role) => {
            const item = workspaceInfo[role];
            const Icon = item.Icon;
            const selected = role === activeRole;
            const assigned = assignedRoles.includes(role);
            const canPreview = role === "hr_admin" && user?.role === "employee";
            const canSelect = assigned || canPreview;
            const label = canPreview ? "HR preview" : item.label;
            return (
              <button
                key={role}
                type="button"
                role="option"
                aria-selected={selected}
                aria-disabled={!canSelect}
                disabled={!canSelect}
                title={canSelect ? undefined : "This role is not assigned to your account"}
                className={cn("workspace-switcher-option", item.className, selected && "is-current", !canSelect && "is-unassigned")}
                onClick={() => {
                  setOpen(false);
                  if (!selected && assigned) router.push(item.path);
                  else if (!selected && canPreview) router.push(`${item.path}?preview=1`);
                }}
              >
                <Icon size={14} aria-hidden="true" />
                <span>{label}</span>
                {selected && <Check size={13} className="workspace-switcher-check" aria-label="Current workspace" />}
              </button>
            );
          })}
          {assignedRoles.length === 0 && <p className="workspace-switcher-empty"><Circle size={12} /> Sign in to view assigned workspaces</p>}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
