
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, ClipboardList, Clock, CheckCircle, AlertCircle } from "lucide-react";
import ManagerSidebar from "@/components/layout/ManagerSidebar";
import Topbar from "@/components/layout/Topbar";
import { getTeamTasks } from "@/features/manager/managerService";

type TeamTask = {
  id: string | number;
  title?: string;
  description?: string;
  status?: string;
  priority?: string;
  employeeName?: string;
  assigneeName?: string;
  dueDate?: string;
  isOverdue?: boolean;
};

export default function ManagerTasksPage() {
  const router = useRouter();

  const [tasks, setTasks] = useState<TeamTask[]>([]);
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadTasks() {
    setLoading(true);
    setError("");

    try {
      const result = await getTeamTasks(
        status === "all" ? {} : { status }
      );

      const data = result.tasks ?? result;
      setTasks(
        Array.isArray(data) ? data : data.tasks ?? []
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load team tasks."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const token = sessionStorage.getItem("token");

    if (!token) {
      router.replace("/login");
      return;
    }

    loadTasks();
  }, [status]);

  const todoCount = tasks.filter(
    (task) => task.status?.toLowerCase() === "todo"
  ).length;

  const inProgressCount = tasks.filter(
    (task) => task.status?.toLowerCase() === "in_progress"
  ).length;

  const doneCount = tasks.filter(
    (task) => task.status?.toLowerCase() === "done"
  ).length;

  const overdueCount = tasks.filter(
    (task) => task.isOverdue
  ).length;

  return (
    <div className="min-h-screen bg-gray-50">
      <ManagerSidebar />

      <main className="md:ml-64">
        <Topbar
          employee={{ name: "Manager", designation: "Manager" }}
          onOpenProfile={() => {}}
          onGoDashboard={() => router.push("/manager/dashboard")}
          isProfilePage={false}
          sidebarOpen={true}
          onToggleSidebar={() => {}}
        />

        <div className="space-y-6 p-6 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Task Management
              </h1>
              <p className="mt-1 text-sm text-gray-500">
                Monitor tasks assigned to your team.
              </p>
            </div>

            <button
              onClick={loadTasks}
              className="flex items-center gap-2 rounded-lg border bg-white px-4 py-2 text-sm hover:bg-gray-100"
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>

          {error && (
            <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "To Do", value: todoCount, icon: ClipboardList },
              { label: "In Progress", value: inProgressCount, icon: Clock },
              { label: "Completed", value: doneCount, icon: CheckCircle },
              { label: "Overdue", value: overdueCount, icon: AlertCircle },
            ].map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.label}
                  className="rounded-xl border bg-white p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-gray-500">{item.label}</p>
                    <Icon size={20} className="text-gray-500" />
                  </div>
                  <p className="mt-3 text-2xl font-bold text-gray-900">
                    {item.value}
                  </p>
                </div>
              );
            })}
          </div>

          <section className="overflow-hidden rounded-xl border bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b p-5">
              <h2 className="font-semibold text-gray-900">Team Tasks</h2>

              <select
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                className="rounded-lg border px-3 py-2 text-sm"
              >
                <option value="all">All tasks</option>
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="done">Completed</option>
              </select>
            </div>

            {loading ? (
              <p className="p-8 text-center text-gray-500">
                Loading team tasks...
              </p>
            ) : tasks.length === 0 ? (
              <p className="p-8 text-center text-gray-500">
                No tasks found.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 text-gray-500">
                    <tr>
                      <th className="p-4">Task</th>
                      <th className="p-4">Assigned To</th>
                      <th className="p-4">Priority</th>
                      <th className="p-4">Due Date</th>
                      <th className="p-4">Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {tasks.map((task) => (
                      <tr key={task.id} className="border-t">
                        <td className="p-4">
                          <p className="font-medium text-gray-900">
                            {task.title ?? "Untitled task"}
                          </p>
                          <p className="mt-1 max-w-xs truncate text-xs text-gray-500">
                            {task.description ?? ""}
                          </p>
                        </td>

                        <td className="p-4">
                          {task.employeeName ??
                            task.assigneeName ??
                            "Unassigned"}
                        </td>

                        <td className="p-4 capitalize">
                          {task.priority ?? "—"}
                        </td>

                        <td className="p-4">
                          {task.dueDate ?? "—"}
                        </td>

                        <td className="p-4">
                          <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium">
                            {(task.status ?? "Unknown").replace("_", " ")}
                          </span>

                          {task.isOverdue && (
                            <span className="ml-2 text-xs font-semibold text-red-600">
                              Overdue
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
