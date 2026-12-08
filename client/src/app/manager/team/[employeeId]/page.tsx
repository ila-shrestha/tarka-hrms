
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  UserRound,
  CalendarDays,
  ClipboardList,
  RefreshCw,
} from "lucide-react";

import ManagerSidebar from "@/components/layout/ManagerSidebar";
import Topbar from "@/components/layout/Topbar";
import { getTeamMember } from "@/features/manager/managerService";

type MemberDetails = {
  employee?: {
    id?: string | number;
    fullName?: string;
    name?: string;
    email?: string;
    designation?: string;
    department?: string;
    phone?: string;
    status?: string;
  };
  attendance?: unknown[];
  tasks?: unknown[];
  leaveBalances?: unknown[];
  recentLeaveRequests?: unknown[];
};

export default function ManagerEmployeeDetailsPage() {
  const router = useRouter();
  const params = useParams();
  const employeeId = params.employeeId as string;

  const [details, setDetails] = useState<MemberDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadDetails() {
    setLoading(true);
    setError("");

    try {
      const result = await getTeamMember(employeeId);
      setDetails(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load employee details."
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

    if (employeeId) {
      loadDetails();
    }
  }, [employeeId]);

  const employee = details?.employee;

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
          <button
            onClick={() => router.push("/manager/team")}
            className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft size={17} />
            Back to My Team
          </button>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Employee Details
              </h1>
              <p className="mt-1 text-sm text-gray-500">
                View employee information and work activity.
              </p>
            </div>

            <button
              onClick={loadDetails}
              className="flex items-center gap-2 rounded-lg border bg-white px-4 py-2 text-sm hover:bg-gray-100"
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="rounded-xl border bg-white p-10 text-center text-gray-500">
              Loading employee details...
            </div>
          ) : error ? (
            <div className="rounded-xl bg-red-50 p-5 text-sm text-red-700">
              {error}
            </div>
          ) : details ? (
            <>
              <section className="rounded-xl border bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-50">
                    <UserRound size={30} className="text-blue-600" />
                  </div>

                  <div>
                    <h2 className="text-xl font-bold text-gray-900">
                      {employee?.fullName ?? employee?.name ?? "Employee"}
                    </h2>
                    <p className="text-sm text-gray-500">
                      {employee?.designation ?? "Designation not available"}
                    </p>
                    <p className="mt-1 text-sm text-gray-500">
                      {employee?.email ?? "Email not available"}
                    </p>
                  </div>

                  {employee?.status && (
                    <span className="ml-auto rounded-full bg-gray-100 px-3 py-1 text-xs capitalize">
                      {employee.status}
                    </span>
                  )}
                </div>

                <div className="mt-6 grid gap-4 border-t pt-5 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <p className="text-xs text-gray-500">Department</p>
                    <p className="mt-1 font-medium">
                      {employee?.department ?? "—"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">Phone</p>
                    <p className="mt-1 font-medium">
                      {employee?.phone ?? "—"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">Employee ID</p>
                    <p className="mt-1 font-medium">
                      {employee?.id ?? employeeId}
                    </p>
                  </div>
                </div>
              </section>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    title: "Attendance Records",
                    value: details.attendance?.length ?? 0,
                    icon: CalendarDays,
                  },
                  {
                    title: "Assigned Tasks",
                    value: details.tasks?.length ?? 0,
                    icon: ClipboardList,
                  },
                  {
                    title: "Leave Balances",
                    value: details.leaveBalances?.length ?? 0,
                    icon: CalendarDays,
                  },
                  {
                    title: "Recent Leave Requests",
                    value: details.recentLeaveRequests?.length ?? 0,
                    icon: CalendarDays,
                  },
                ].map((item) => {
                  const Icon = item.icon;

                  return (
                    <div
                      key={item.title}
                      className="rounded-xl border bg-white p-5 shadow-sm"
                    >
                      <Icon size={20} className="text-gray-500" />
                      <p className="mt-3 text-sm text-gray-500">
                        {item.title}
                      </p>
                      <p className="mt-1 text-2xl font-bold text-gray-900">
                        {item.value}
                      </p>
                    </div>
                  );
                })}
              </div>

              {[
                {
                  title: "Attendance History",
                  data: details.attendance,
                },
                {
                  title: "Assigned Tasks",
                  data: details.tasks,
                },
                {
                  title: "Leave Balances",
                  data: details.leaveBalances,
                },
                {
                  title: "Recent Leave Requests",
                  data: details.recentLeaveRequests,
                },
              ].map((section) => (
                <section
                  key={section.title}
                  className="rounded-xl border bg-white shadow-sm"
                >
                  <div className="border-b p-5">
                    <h2 className="font-semibold text-gray-900">
                      {section.title}
                    </h2>
                  </div>

                  {section.data && section.data.length > 0 ? (
                   <div className="overflow-x-auto p-5">
  <pre className="whitespace-pre-wrap break-all text-xs text-gray-600">
    {JSON.stringify(section.data, null, 2)}
  </pre>
</div>
                  ) : (
                    <p className="p-6 text-sm text-gray-500">
                      No records available.
                    </p>
                  )}
                </section>
              ))}
            </>
          ) : (
            <div className="rounded-xl border bg-white p-8 text-center text-gray-500">
              Employee information not found.
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
