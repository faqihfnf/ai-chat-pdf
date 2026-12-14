import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import SignInForm from "@/components/sections/auth/SignInForm";
import { auth } from "@/lib/auth";
import { getSafeCallbackURL } from "@/lib/safe-callback-url";

export const metadata: Metadata = {
  title: "Sign in | AI Chat PDF",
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
    <div className="min-h-screen flex items-center justify-center px-4 pt-20 pb-10 bg-gradient-to-tr from-amber-100 via-orange-100 to-rose-200">
      <SignInForm callbackURL={callbackURL} hasError={Boolean(params.error)} />
    </div>
  );
}
