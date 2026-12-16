import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import SignInForm from "@/components/sections/auth/SignInForm";
import { auth } from "@/lib/auth";
import { getSafeCallbackURL } from "@/lib/safe-callback-url";

export const metadata: Metadata = {
  title: "Masuk | Pedeef",
};

type SignInPageProps = {
  searchParams: Promise<{ callbackURL?: string | string[]; error?: string | string[] }>;
};

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const params = await searchParams;
  const callbackURL = getSafeCallbackURL(params.callbackURL);

  const session = await auth.api.getSession({ headers: await headers() });
  if (session) {
    redirect(callbackURL);
  }

  return (
    <div className="hero-dot-grid flex min-h-[calc(100dvh-3.5rem)] items-center justify-center px-4 py-10">
      <div className="relative z-10 flex w-full justify-center">
        <SignInForm callbackURL={callbackURL} hasError={Boolean(params.error)} />
      </div>
    </div>
  );
}
