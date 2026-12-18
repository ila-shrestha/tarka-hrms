"use client";
import { useRouter } from "next/navigation";
import ManagerSidebar from "@/components/layout/ManagerSidebar";
import Topbar from "@/components/layout/Topbar";
export default function FeaturePage(){ const router=useRouter(); return <div className="hr-shell manager-shell"><ManagerSidebar/><main className="hr-main"><Topbar employee={{name:"Manager",designation:"Manager"}} onOpenProfile={()=>router.push("/manager/profile")} onGoDashboard={()=>router.push("/manager/dashboard")} isProfilePage={false} sidebarOpen={false} onToggleSidebar={()=>{}}/><section className="manager-dashboard"><span className="hr-eyebrow">MANAGER WORKSPACE</span><h1>This feature needs backend support</h1><p className="manager-empty">The current API does not expose this operation yet. No sample records or simulated results are displayed.</p></section></main></div>; }
