
"use client";

import { useRouter } from "next/navigation";
import Login from "../pages/Login";

export default function Home() {
  const router = useRouter();

  function handleLogin(data) {
    sessionStorage.setItem("token", data.token);
    sessionStorage.setItem("user", JSON.stringify(data.user));

    router.push("/employee/dashboard");
  }

  return <Login onLogin={handleLogin} />;
}

