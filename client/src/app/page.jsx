
"use client";

import { useRouter } from "next/navigation";
import Login from "../pages/Login";

export default function Home() {
  const router = useRouter();

  return (
    <Login onLogin={() => router.push("/employee/dashboard")} />
  );
}
