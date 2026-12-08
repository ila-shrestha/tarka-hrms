
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  CheckCircle,
  XCircle,
  Clock,
  RefreshCw,
} from "lucide-react";

import ManagerSidebar from "@/components/layout/ManagerSidebar";
import Topbar from "@/components/layout/Topbar";
import {
  getTeamLeave,
  getTeamLeaveBalances,
} from "@/features/manager/managerService";

type LeaveRequest = {
  id: string | number;
  employeeId?: string;
  employeeName?: string;
  fullName?: string;
  leaveType?: string;
  type?: string;
  startDate?: string;
  endDate?: string;
  status?: string;
  reason?: string;
};

type LeaveBalance = {
  employeeId?: string;
  employeeName?: string;
  fullName?: string;
  leaveType?: string;
  allocated?: number;
  used?: number;
  remaining?: number;
  pending?: number;
};

export default function ManagerLeavePage() {
  const router = useRouter();

  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [balances, setBalances] = useState<LeaveBalance[]>([]);
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  async function loadLeaveData() {
    setLoading(true);
    setError("");

    try {
      const filters = status === "all" ? {} : { status };

      const [requestResult, balanceResult] = await Promise.all([
        getTeamLeave(filters),
        getTeamLeaveBalances(new Date().getFullYear()),
      ]);

      const requestData =
        requestResult.requests ?? requestResult;

      setRequests(
        Array.isArray(requestData)
          ? requestData
          : requestData.requests ?? []
      );

      const balanceData =
        balanceResult.balances ?? balanceResult;

      setBalances(
        Array.isArray(balanceData)
          ? balanceData
          : balanceData.balances ?? []
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load leave information."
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

    loadLeaveData();
  }, [status]);

  const pendingCount = requests.filter(
    (request) => request.status?.toLowerCase() === "pending"
  ).length;

  const approvedCount = requests.filter(
    (request) => request.status?.toLowerCase() === "approved"
  ).length;

  const rejectedCount = requests.filter(
    (request) => request.status?.toLowerCase() === "rejected"
  ).length;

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
          employee={{
            name: "Manager",
            designation: "Manager",
          }}
          onOpenProfile={() => {}}
          onGoDashboard={() => router.push("/manager/dashboard")}
          isProfilePage={false}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() =>
            setSidebarOpen((open) => !open)
          }
        />

        <div className="p-6 md:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Leave Management
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                Monitor your team's leave requests and balances.
              </p>
            </div>

            <button
              onClick={loadLeaveData}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {[
              {
                label: "Total Requests",
                value: requests.length,
                icon: CalendarDays,
              },
              {
                label: "Pending",
                value: pendingCount,
                icon: Clock,
              },
              {
                label: "Approved",
                value: approvedCount,
                icon: CheckCircle,
              },
              {
                label: "Rejected",
                value: rejectedCount,
                icon: XCircle,
              },
            ].map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.label}
                  className="rounded-xl border bg-white p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-gray-500">
                      {item.label}
                    </p>
                    <Icon size={20} className="text-gray-500" />
                  </div>

                  <p className="mt-3 text-2xl font-bold text-gray-900">
                    {item.value}
                  </p>
                </div>
              );
            })}
          </div>

          <section className="rounded-xl border bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b p-5">
              <h2 className="font-semibold text-gray-900">
                Team Leave Requests
              </h2>

              <select
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                className="rounded-lg border px-3 py-2 text-sm"
              >
                <option value="all">All requests</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            {loading ? (
              <p className="p-8 text-center text-gray-500">
                Loading leave requests...
              </p>
            ) : requests.length === 0 ? (
              <p className="p-8 text-center text-gray-500">
                No leave requests found.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-left text-gray-500">
                    <tr>
                      <th className="p-4">Employee</th>
                      <th className="p-4">Leave Type</th>
                      <th className="p-4">Start Date</th>
                      <th className="p-4">End Date</th>
                      <th className="p-4">Reason</th>
                      <th className="p-4">Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {requests.map((request) => (
                      <tr key={request.id} className="border-t">
                        <td className="p-4 font-medium text-gray-900">
                          {request.employeeName ??
                            request.fullName ??
                            request.employeeId ??
                            "Employee"}
                        </td>

                        <td className="p-4">
                          {request.leaveType ?? request.type ?? "—"}
                        </td>

                        <td className="p-4">
                          {request.startDate ?? "—"}
                        </td>

                        <td className="p-4">
                          {request.endDate ?? "—"}
                        </td>

                        <td className="p-4 max-w-xs">
                          {request.reason ?? "—"}
                        </td>

                        <td className="p-4">
                          <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium capitalize">
                            {request.status ?? "Unknown"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-xl border bg-white shadow-sm">
            <div className="border-b p-5">
              <h2 className="font-semibold text-gray-900">
                Team Leave Balances
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                Leave allocation and remaining balance for this year.
              </p>
            </div>

            {loading ? (
              <p className="p-8 text-center text-gray-500">
                Loading leave balances...
              </p>
            ) : balances.length === 0 ? (
              <p className="p-8 text-center text-gray-500">
                No leave balance information found.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-left text-gray-500">
                    <tr>
                      <th className="p-4">Employee</th>
                      <th className="p-4">Leave Type</th>
                      <th className="p-4">Allocated</th>
                      <th className="p-4">Used</th>
                      <th className="p-4">Pending</th>
                      <th className="p-4">Remaining</th>
                    </tr>
                  </thead>

                  <tbody>
                    {balances.map((balance, index) => (
                      <tr
                        key={`${balance.employeeId}-${balance.leaveType}-${index}`}
                        className="border-t"
                      >
                        <td className="p-4 font-medium">
                          {balance.employeeName ??
                            balance.fullName ??
                            balance.employeeId ??
                            "Employee"}
                        </td>

                        <td className="p-4">
                          {balance.leaveType ?? "—"}
                        </td>

                        <td className="p-4">
                          {balance.allocated ?? 0}
                        </td>

                        <td className="p-4">
                          {balance.used ?? 0}
                        </td>

                        <td className="p-4">
                          {balance.pending ?? 0}
                        </td>

                        <td className="p-4 font-semibold">
                          {balance.remaining ?? 0}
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
