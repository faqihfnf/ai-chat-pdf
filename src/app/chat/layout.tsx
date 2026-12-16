import { redirect } from "next/navigation";
import { Suspense } from "react";
import ChatShell from "@/components/chat/ChatShell";
import ResumePendingUpload from "@/components/chat/ResumePendingUpload";
import { getSession } from "@/lib/session";

export default async function ChatLayout({ children }: { children: React.ReactNode }) {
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
      <ChatShell>{children}</ChatShell>
    </>
  );
}
