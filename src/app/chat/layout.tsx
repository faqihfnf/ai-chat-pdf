import { redirect } from "next/navigation";
import React, { Suspense } from "react";
import DashboardShell from "@/components/sections/dashboard/DashboardShell";
import ResumePendingUpload from "@/components/sections/dashboard/ResumePendingUpload";
import { getSession } from "@/lib/session";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // The proxy only checks that a session cookie exists; this confirms it is valid.
  const session = await getSession();
  if (!session) {
    redirect("/sign-in?callbackURL=%2Fchat");
  }

  return (
    <>
      <Suspense>
        <ResumePendingUpload />
      </Suspense>
      <DashboardShell>{children}</DashboardShell>
    </>
  );
}
