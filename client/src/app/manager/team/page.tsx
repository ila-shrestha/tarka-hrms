
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Users,
  RefreshCw,
  Eye,
  Search,
} from "lucide-react";

import ManagerSidebar from "@/components/layout/ManagerSidebar";
import Topbar from "@/components/layout/Topbar";
import { getTeamMember } from "@/features/manager/managerService";

type TeamMember = {
  id: string | number;
  employeeId?: string;
  fullName?: string;
  name?: string;
  email?: string;
  designation?: string;
  department?: string;
  status?: string;
};

export default function ManagerTeamPage() {
  const router = useRouter();

  const [members, setMembers] = useState<TeamMember[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  async function loadTeam() {
    setLoading(true);
    setError("");

    try {
      // The manager API provides member details by employee ID.
      // We will connect the team-list endpoint when its response
      // shape is confirmed.
      setMembers([]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load team members."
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

    loadTeam();
  }, []);

  const filteredMembers = members.filter((member) => {
    const name = member.fullName ?? member.name ?? "";
    const email = member.email ?? "";

    return (
      name.toLowerCase().includes(search.toLowerCase()) ||
      email.toLowerCase().includes(search.toLowerCase())
    );
  });

    return (
  <div className={`hr-shell manager-shell${sidebarOpen ? " hr-shell-sidebar-open" : ""}`}>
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
          employee={{ name: "Manager", designation: "Manager" }}
          onOpenProfile={() => {}}
          onGoDashboard={() => router.push("/manager/dashboard")}
          isProfilePage={false}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((open) => !open)}
        />

        <div className="space-y-6 p-6 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                My Team
              </h1>
              <p className="mt-1 text-sm text-gray-500">
                View and manage your direct reports.
              </p>
            </div>

            <button
              onClick={loadTeam}
              className="flex items-center gap-2 rounded-lg border bg-white px-4 py-2 text-sm hover:bg-gray-100"
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-500">Team Members</p>
                <Users size={21} className="text-gray-500" />
              </div>
              <p className="mt-3 text-2xl font-bold text-gray-900">
                {members.length}
              </p>
            </div>

            <div className="rounded-xl border bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-500">Search Results</p>
                <Search size={21} className="text-gray-500" />
              </div>
              <p className="mt-3 text-2xl font-bold text-gray-900">
                {filteredMembers.length}
              </p>
            </div>
          </div>

          <section className="overflow-hidden rounded-xl border bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b p-5">
              <h2 className="font-semibold text-gray-900">
                Team Directory
              </h2>

              <input
                type="search"
                placeholder="Search employees..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm sm:w-64"
              />
            </div>

            {error ? (
              <p className="p-8 text-center text-red-600">{error}</p>
            ) : loading ? (
              <p className="p-8 text-center text-gray-500">
                Loading team members...
              </p>
            ) : filteredMembers.length === 0 ? (
              <div className="p-10 text-center">
                <Users size={32} className="mx-auto text-gray-400" />
                <p className="mt-3 font-medium text-gray-700">
                  No team members to display yet.
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  The team-list API still needs to be connected.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 text-gray-500">
                    <tr>
                      <th className="p-4">Employee</th>
                      <th className="p-4">Email</th>
                      <th className="p-4">Department</th>
                      <th className="p-4">Designation</th>
                      <th className="p-4">Status</th>
                      <th className="p-4">Details</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredMembers.map((member) => (
                      <tr key={member.id} className="border-t">
                        <td className="p-4 font-medium text-gray-900">
                          {member.fullName ?? member.name ?? "Employee"}
                        </td>
                        <td className="p-4">{member.email ?? "—"}</td>
                        <td className="p-4">{member.department ?? "—"}</td>
                        <td className="p-4">{member.designation ?? "—"}</td>
                        <td className="p-4 capitalize">
                          {member.status ?? "—"}
                        </td>
                        <td className="p-4">
                          <button
                            onClick={() =>
                              router.push(`/manager/team/${member.id}`)
                            }
                            className="flex items-center gap-2 text-blue-600 hover:underline"
                          >
                            <Eye size={16} />
                            View
                          </button>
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
