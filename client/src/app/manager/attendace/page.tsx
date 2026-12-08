
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, UsersRound, Clock3, Coffee, CalendarDays } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import Topbar from "@/components/layout/Topbar";
import ManagerSidebar from "@/components/layout/ManagerSidebar";

import {
  getLiveTeamAttendance,
  getTeamAttendance,
  getEmployeeAttendance,
} from "@/features/manager/managerService";

type Member = {
  employeeId?: number;
  id?: number;
  fullName?: string;
  employeeName?: string;
  state?: string;
  workedHours?: number;
  breakHours?: number;
  sessionStartedAt?: string | null;
  breakStartedAt?: string | null;
};

type AttendanceSession = {
  id?: number;
  employeeId?: number;
  fullName?: string;
  employeeName?: string;
  date?: string;
  attendanceDate?: string;
  clockIn?: string;
  clockOut?: string | null;
  checkIn?: string;
  checkOut?: string | null;
  startTime?: string;
  endTime?: string | null;
  workedHours?: number;
  breakHours?: number;
  status?: string;
  state?: string;
};

type Summary = {
  working: number;
  onBreak: number;
  notStarted: number;
};

function formatDate(value?: string | null) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString();
}

function formatHours(value?: number) {
  return `${Number(value || 0).toFixed(1)} hrs`;
}

export default function ManagerAttendancePage() {
  const router = useRouter();

  const [profile, setProfile] = useState({
    name: "Manager",
    designation: "Manager",
  });

  const [members, setMembers] = useState<Member[]>([]);
  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [summary, setSummary] = useState<Summary>({
    working: 0,
    onBreak: 0,
    notStarted: 0,
  });

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const loadAttendance = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const liveResult = await getLiveTeamAttendance();

      setMembers(liveResult.members ?? []);
      setSummary({
        working: liveResult.summary?.working ?? 0,
        onBreak: liveResult.summary?.onBreak ?? 0,
        notStarted: liveResult.summary?.notStarted ?? 0,
      });

      const filters = {
        from: from || undefined,
        to: to || undefined,
        limit: 100,
      };

      const historyResult = employeeId
        ? await getEmployeeAttendance(employeeId, filters)
        : await getTeamAttendance(filters);

      setSessions(historyResult.sessions ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load attendance records."
      );
    } finally {
      setLoading(false);
    }
  }, [from, to, employeeId]);

  useEffect(() => {
    const token = sessionStorage.getItem("token");
    let user;

    try {
      user = JSON.parse(sessionStorage.getItem("user") || "null");
    } catch {
      user = null;
    }

    if (!token || !user) {
      router.replace("/");
      return;
    }

    if (user.role !== "manager") {
      router.replace(
        user.role === "hr_admin"
          ? "/hr/dashboard"
          : "/employee/dashboard"
      );
      return;
    }

    if (user.mustChangePassword) {
      router.replace("/employee/change-password");
      return;
    }

    if (user.fullName) {
      setProfile({
        name: user.fullName,
        designation: "Manager",
      });
    }

    void loadAttendance();
  }, [router, retry, loadAttendance]);

  const stats = [
    {
      label: "Working",
      value: summary.working,
      icon: Clock3,
    },
    {
      label: "On break",
      value: summary.onBreak,
      icon: Coffee,
    },
    {
      label: "Not started",
      value: summary.notStarted,
      icon: UsersRound,
    },
    {
      label: "Team members",
      value: members.length,
      icon: CalendarDays,
    },
  ];

  return (
    <div
      className={`hr-shell manager-shell${
        sidebarOpen ? " hr-shell-sidebar-open" : ""
      }`}
    >
      <ManagerSidebar />

      {sidebarOpen && (
        <button
          type="button"
          className="hr-sidebar-backdrop"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <main className="hr-main">
        <Topbar
          employee={profile}
          onOpenProfile={() =>
            document.getElementById("attendance-overview")?.scrollIntoView({
              behavior: "smooth",
            })
          }
          onGoDashboard={() => router.push("/manager/dashboard")}
          isProfilePage={false}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((open) => !open)}
        />

        <div className="manager-dashboard" id="attendance-overview">
          <div className="manager-heading">
            <div>
              <span className="hr-eyebrow">
                PEOPLE LEADERSHIP / YOUR TEAM
              </span>
              <h1>Team Attendance</h1>
              <p>Monitor your direct reports' attendance and working hours.</p>
            </div>

            <Button
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => setRetry((value) => value + 1)}
            >
              <RefreshCw size={14} />
              Refresh
            </Button>
          </div>

          {error && (
            <div className="hr-data-errors" role="alert">
              <span>{error}</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRetry((value) => value + 1)}
              >
                Retry
              </Button>
            </div>
          )}

          <div className="manager-stats">
            {stats.map((stat) => {
              const Icon = stat.icon;

              return (
                <Card className="hr-card manager-stat" key={stat.label}>
                  <Icon size={18} />
                  <span>{stat.label}</span>
                  <strong>{loading ? "—" : stat.value}</strong>
                </Card>
              );
            })}
          </div>

          <Card className="hr-card">
            <CardHeader>
              <CardTitle>Live team attendance</CardTitle>
              <CardDescription>
                Current attendance status of your direct reports.
              </CardDescription>
            </CardHeader>

            <CardContent className="manager-team-list">
              {loading ? (
                [1, 2, 3].map((item) => (
                  <Skeleton className="manager-skeleton" key={item} />
                ))
              ) : members.length ? (
                members.map((member, index) => {
                  const name =
                    member.fullName ||
                    member.employeeName ||
                    "Team member";

                  const state = member.state || "idle";

                  return (
                    <div
                      className="manager-person"
                      key={member.employeeId ?? member.id ?? index}
                    >
                      <span className="hr-initials">
                        {name
                          .split(/\s+/)
                          .map((part) => part[0])
                          .slice(0, 2)
                          .join("")}
                      </span>

                      <div className="min-w-0">
                        <strong>{name}</strong>
                        <small>
                          {formatHours(member.workedHours)} worked
                          {" · "}
                          {formatHours(member.breakHours)} break
                        </small>
                        {member.sessionStartedAt && (
                          <small>
                            Started: {formatDate(member.sessionStartedAt)}
                          </small>
                        )}
                      </div>

                      <Badge
                        variant={state === "working" ? "active" : "subtle"}
                      >
                        {state.replace("_", " ")}
                      </Badge>
                    </div>
                  );
                })
              ) : (
                <p className="manager-empty">
                  No live team attendance records found.
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="hr-card mt-6">
            <CardHeader>
              <CardTitle>Attendance history</CardTitle>
              <CardDescription>
                Filter attendance records by date or team member.
              </CardDescription>
            </CardHeader>

            <CardContent>
              <div className="flex flex-wrap items-end gap-4 mb-6">
                <div className="space-y-2">
                  <label htmlFor="attendance-from" className="text-sm font-medium">
                    From
                  </label>
                  <input
                    id="attendance-from"
                    type="date"
                    value={from}
                    onChange={(event) => setFrom(event.target.value)}
                    className="border rounded-md px-3 py-2 text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="attendance-to" className="text-sm font-medium">
                    To
                  </label>
                  <input
                    id="attendance-to"
                    type="date"
                    value={to}
                    min={from || undefined}
                    onChange={(event) => setTo(event.target.value)}
                    className="border rounded-md px-3 py-2 text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="attendance-employee" className="text-sm font-medium">
                    Team member
                  </label>
                  <select
                    id="attendance-employee"
                    value={employeeId}
                    onChange={(event) => setEmployeeId(event.target.value)}
                    className="border rounded-md px-3 py-2 text-sm"
                  >
                    <option value="">All team members</option>
                    {members.map((member, index) => {
                      const id = member.employeeId ?? member.id;

                      if (!id) return null;

                      return (
                        <option key={id ?? index} value={id}>
                          {member.fullName ||
                            member.employeeName ||
                            `Employee ${id}`}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <Button
                  variant="outline"
                  onClick={() => {
                    setFrom("");
                    setTo("");
                    setEmployeeId("");
                  }}
                >
                  Clear filters
                </Button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b text-muted-foreground">
                      <th className="py-3 pr-4">Employee</th>
                      <th className="py-3 pr-4">Date</th>
                      <th className="py-3 pr-4">Clock in</th>
                      <th className="py-3 pr-4">Clock out</th>
                      <th className="py-3 pr-4">Worked</th>
                      <th className="py-3">Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {loading ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center">
                          Loading attendance records...
                        </td>
                      </tr>
                    ) : sessions.length ? (
                      sessions.map((session, index) => (
                        <tr
                          key={session.id ?? index}
                          className="border-b last:border-0"
                        >
                          <td className="py-3 pr-4 font-medium">
                            {session.fullName ||
                              session.employeeName ||
                              (session.employeeId
                                ? `Employee ${session.employeeId}`
                                : "—")}
                          </td>
                          <td className="py-3 pr-4">
                            {formatDate(
                              session.date || session.attendanceDate
                            )}
                          </td>
                          <td className="py-3 pr-4">
                            {formatDate(
                              session.clockIn ||
                                session.checkIn ||
                                session.startTime
                            )}
                          </td>
                          <td className="py-3 pr-4">
                            {formatDate(
                              session.clockOut ||
                                session.checkOut ||
                                session.endTime
                            )}
                          </td>
                          <td className="py-3 pr-4">
                            {formatHours(session.workedHours)}
                          </td>
                          <td className="py-3">
                            {session.status ||
                              session.state ||
                              "—"}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-8 text-center text-muted-foreground"
                        >
                          No attendance history found for these filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <p className="text-xs text-muted-foreground mt-4">
                Showing up to 100 attendance records.
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
