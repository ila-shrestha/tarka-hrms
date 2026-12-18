
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import {
  UsersRound,
  Clock3,
  CalendarDays,
  CheckCircle2,
  ListTodo,
  RefreshCw,
  Bell,
} from "lucide-react";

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
  getManagerDashboard,
  getLiveTeamAttendance,
} from "@/features/manager/managerService";

type DashboardData = {
  manager: { id: number; fullName: string };
  team: {
    total: number;
    active: number;
    onLeave: number;
    inactive: number;
  };
  attendanceToday: {
    working: number;
    onBreak: number;
    notStarted: number;
  };
  leave: {
    pendingRequests: number;
    onLeaveToday: number;
  };
  tasks: {
    todo: number;
    inProgress: number;
    done: number;
    overdue: number;
  };
  unreadNotifications: number;
};

type LiveMember = {
  employeeId?: number;
  id?: number;
  fullName?: string;
  employeeName?: string;
  state?: string;
  workedHours?: number;
  breakHours?: number;
};

export default function ManagerDashboardPage() {
  const router = useRouter();

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [members, setMembers] = useState<LiveMember[]>([]);
  const [profile, setProfile] = useState({
    name: "Manager",
    designation: "Manager",
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attendanceError, setAttendanceError] = useState("");
  const [retry, setRetry] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    setAttendanceError("");

    try {
      // Load dashboard statistics first.
      const dashboardResult = await getManagerDashboard();

      const data = dashboardResult.dashboard ?? dashboardResult;

      setDashboard(data);

      if (data.manager?.fullName) {
        setProfile({
          name: data.manager.fullName,
          designation: "Manager",
        });
      }

      // Load live attendance independently.
      try {
        const attendanceResult = await getLiveTeamAttendance();
        setMembers(attendanceResult.members ?? []);
      } catch (err) {
        setMembers([]);
        setAttendanceError(
          err instanceof Error
            ? err.message
            : "Unable to load live attendance."
        );
      }
    } catch (err) {
      setDashboard(null);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load manager dashboard."
      );
    } finally {
      setLoading(false);
    }
  }, []);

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

    void loadDashboard();
  }, [router, retry, loadDashboard]);

  const stats = dashboard
    ? [
        {
          label: "Direct reports",
          value: dashboard.team.total,
          detail: `${dashboard.team.active} active team members`,
          icon: UsersRound,
        },
        {
          label: "Working today",
          value: dashboard.attendanceToday.working,
          detail: `${dashboard.attendanceToday.onBreak} currently on break`,
          icon: Clock3,
        },
        {
          label: "Pending leave",
          value: dashboard.leave.pendingRequests,
          detail: `${dashboard.leave.onLeaveToday} on leave today`,
          icon: CalendarDays,
        },
        {
          label: "Completed tasks",
          value: dashboard.tasks.done,
          detail: `${dashboard.tasks.overdue} overdue tasks`,
          icon: CheckCircle2,
        },
      ]
    : [];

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
          onOpenProfile={() => router.push("/manager/profile")}
          onGoDashboard={() => router.push("/manager/dashboard")}
          isProfilePage={false}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((open) => !open)}
        />

        <div className="manager-dashboard" id="manager-overview">
          <div className="manager-heading">
            <div>
              <span className="hr-eyebrow">
                PEOPLE LEADERSHIP / YOUR TEAM
              </span>
              <h1>Welcome, {profile.name}.</h1>
              <p>Here's what's happening with your team today.</p>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setRetry((value) => value + 1)}
              disabled={loading}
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
            {stats.length
              ? stats.map((stat) => {
                  const Icon = stat.icon;

                  return (
                    <Card className="hr-card manager-stat" key={stat.label}>
                      <Icon size={18} />
                      <span>{stat.label}</span>
                      <strong>{stat.value}</strong>
                      <small>{stat.detail}</small>
                    </Card>
                  );
                })
              : loading
                ? [1, 2, 3, 4].map((item) => (
                    <Card className="hr-card manager-stat" key={item}>
                      <Skeleton className="h-5 w-24" />
                      <Skeleton className="h-8 w-16" />
                      <Skeleton className="h-4 w-32" />
                    </Card>
                  ))
                : null}
          </div>

          <div className="manager-content-grid">
            <Card className="hr-card">
              <CardHeader className="hr-section-header">
                <div>
                  <span className="hr-eyebrow">LIVE ATTENDANCE</span>
                  <CardTitle>Who's working today?</CardTitle>
                  <CardDescription>
                    Current attendance status of your direct reports.
                  </CardDescription>
                </div>

                <Badge variant="subtle">
                  {members.length} members
                </Badge>
              </CardHeader>

              <CardContent className="manager-team-list">
                {loading ? (
                  [1, 2, 3].map((item) => (
                    <Skeleton className="manager-skeleton" key={item} />
                  ))
                ) : attendanceError ? (
                  <p className="manager-empty" role="alert">
                    {attendanceError}
                  </p>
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

                        <div>
                          <strong>{name}</strong>
                          <small>
                            {Number(member.workedHours || 0).toFixed(1)} hours
                            worked
                          </small>
                        </div>

                        <Badge
                          variant={
                            state === "working" ? "active" : "subtle"
                          }
                        >
                          {state.replace("_", " ")}
                        </Badge>
                      </div>
                    );
                  })
                ) : (
                  <p className="manager-empty">
                    No live attendance records are available.
                  </p>
                )}
              </CardContent>
            </Card>

            <Card className="hr-card">
              <CardHeader className="hr-section-header">
                <div>
                  <span className="hr-eyebrow">TEAM WORKLOAD</span>
                  <CardTitle>Task overview</CardTitle>
                  <CardDescription>
                    Progress across your team's assigned tasks.
                  </CardDescription>
                </div>

                <ListTodo size={20} />
              </CardHeader>

              <CardContent className="space-y-4">
                {loading ? (
                  <Skeleton className="h-48 w-full" />
                ) : (
                  <>
                    <div className="manager-task-visual">
                      <div className="manager-task-donut">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie data={[
                              { name: "To do", value: dashboard?.tasks.todo ?? 0 },
                              { name: "In progress", value: dashboard?.tasks.inProgress ?? 0 },
                              { name: "Completed", value: dashboard?.tasks.done ?? 0 },
                            ]} dataKey="value" nameKey="name" innerRadius="68%" outerRadius="92%" paddingAngle={3} stroke="none">
                              {["#c3e856", "#40b7a5", "#164d4a"].map((color) => <Cell key={color} fill={color} />)}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="manager-donut-center">
                          <strong>{(dashboard?.tasks.todo ?? 0) + (dashboard?.tasks.inProgress ?? 0) + (dashboard?.tasks.done ?? 0)}</strong>
                          <span>Tasks</span>
                        </div>
                      </div>
                      <div className="manager-task-legend">
                        {[
                          ["To do", dashboard?.tasks.todo ?? 0, "#c3e856"],
                          ["In progress", dashboard?.tasks.inProgress ?? 0, "#40b7a5"],
                          ["Completed", dashboard?.tasks.done ?? 0, "#164d4a"],
                        ].map(([label, value, color]) => (
                          <div className="manager-legend-row" key={label as string}>
                            <span><i style={{ background: color as string }} />{label}</span><strong>{value}</strong>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="manager-overdue-strip">
                      <span>Overdue tasks</span><strong>{dashboard?.tasks.overdue ?? 0}</strong>
                    </div>
                    <div className="manager-overdue-strip">
                      <span>Team members on leave</span><strong>{dashboard?.team.onLeave ?? 0}</strong>
                    </div>
                    <div className="manager-overdue-strip">
                      <span>Unread notifications</span><strong>{dashboard?.unreadNotifications ?? 0}</strong>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
