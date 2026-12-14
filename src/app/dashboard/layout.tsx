import { redirect } from "next/navigation";
import React from "react";
import DashboardShell from "@/components/sections/dashboard/DashboardShell";
import { getSession } from "@/lib/session";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // The proxy only checks that a session cookie exists; this confirms it is valid.
  const session = await getSession();
  if (!session) {
    redirect("/sign-in?callbackURL=%2Fdashboard");
  }

  return <DashboardShell>{children}</DashboardShell>;
}
