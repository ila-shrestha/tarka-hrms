"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, UserRound } from "lucide-react";
import ManagerSidebar from "@/components/layout/ManagerSidebar";
import Topbar from "@/components/layout/Topbar";
import { apiRequest } from "@/lib/api";

type Profile = { fullName?: string; employeeCode?: string; email?: string; phone?: string; department?: string; jobTitle?: string; status?: string; joinDate?: string; managerName?: string };
export default function ManagerProfilePage() {
  const router = useRouter();
  const [profile,setProfile] = useState<Profile|null>(null);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");
  const load = async () => { setLoading(true); setError(""); try { const result=await apiRequest("/employees/me"); setProfile(result.employee); } catch(e) { setError(e instanceof Error ? e.message : "Unable to load profile."); } finally { setLoading(false); } };
  useEffect(()=>{ if(!sessionStorage.getItem("token")) { router.replace("/"); return; } void load(); },[router]);
  const name=profile?.fullName || "Manager";
  return <div className="hr-shell manager-shell"><ManagerSidebar/><main className="hr-main"><Topbar employee={{name,designation:profile?.jobTitle || "Manager"}} onOpenProfile={()=>{}} onGoDashboard={()=>router.push("/manager/dashboard")} isProfilePage sidebarOpen={false} onToggleSidebar={()=>{}}/><section className="manager-dashboard"><div className="manager-heading"><div><span className="hr-eyebrow">YOUR ACCOUNT</span><h1>My Profile</h1><p>Your employee information and work identity.</p></div><button className="manager-refresh" onClick={load} disabled={loading}><RefreshCw size={15}/> Refresh</button></div>{error&&<p role="alert" className="manager-empty">{error}</p>}{loading?<div className="hr-card p-8">Loading profile…</div>:profile?<div className="hr-card manager-profile-card"><div className="manager-profile-avatar"><UserRound size={28}/></div><div><h2>{name}</h2><p>{profile.jobTitle || "Manager"} · {profile.department || "Department not specified"}</p></div><div className="manager-profile-grid">{[["Employee code",profile.employeeCode],["Email",profile.email],["Phone",profile.phone],["Department",profile.department],["Designation",profile.jobTitle],["Status",profile.status],["Joining date",profile.joinDate],["Reporting manager",profile.managerName]].map(([label,value])=><div key={label}><small>{label}</small><strong>{value || "Not provided"}</strong></div>)}</div></div>:<div className="hr-card p-8">No employee profile was returned by the API.</div>}</section></main></div>;
}
