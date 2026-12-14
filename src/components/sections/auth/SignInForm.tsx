"use client";

import { FormEvent, useState } from "react";
import Image from "next/image";
import { Loader, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";

type Props = {
  callbackURL: string;
  hasError: boolean;
};

type Status = "idle" | "sending" | "sent";

export default function SignInForm({ callbackURL, hasError }: Props) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(hasError ? "That sign-in attempt failed or the link has expired. Please try again." : null);

  const errorCallbackURL = `/sign-in?callbackURL=${encodeURIComponent(callbackURL)}&error=1`;

  async function handleGoogle() {
    setError(null);
    setIsGoogleLoading(true);
    const { error } = await authClient.signIn.social({
      provider: "google",
      callbackURL,
      errorCallbackURL,
    });
    // On success the browser is redirected to Google, so only errors land here.
    if (error) {
      setError(error.message ?? "Could not start Google sign-in.");
      setIsGoogleLoading(false);
    }
  }

  async function handleMagicLink(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setStatus("sending");
    const { error } = await authClient.signIn.magicLink({
      email: email.trim(),
      callbackURL,
      errorCallbackURL,
    });
    if (error) {
      setError(error.message ?? "Could not send the sign-in link.");
      setStatus("idle");
      return;
    }
    setStatus("sent");
  }

  const isBusy = status === "sending" || isGoogleLoading;

  return (
    <div className="w-full max-w-sm rounded-xl border border-orange-200/60 bg-white/80 p-6 shadow-lg backdrop-blur-sm">
      <div className="mb-6 flex flex-col items-center text-center">
        <Image src="/logo.png" width={48} height={48} alt="" />
        <h1 className="mt-3 text-2xl font-bold text-slate-900">Sign in</h1>
        <p className="mt-1 text-sm text-slate-600">Chat with your PDFs and use every PDF tool.</p>
      </div>

      {error && (
        <p role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {status === "sent" ? (
        <div className="flex flex-col items-center gap-3 text-center" aria-live="polite">
          <MailCheck className="size-10 text-orange-500" />
          <p className="text-sm text-slate-700">
            We sent a sign-in link to <strong className="break-all">{email.trim()}</strong>. Open it on this device within 10 minutes.
          </p>
          <Button variant="ghost" size="sm" className="text-slate-700" onClick={() => setStatus("idle")}>
            Use a different email
          </Button>
        </div>
      ) : (
        <>
          <Button variant="outline" size="lg" className="w-full" onClick={handleGoogle} disabled={isBusy}>
            {isGoogleLoading ? <Loader className="animate-spin" /> : <Image src="/google.svg" width={16} height={16} alt="" />}
            Continue with Google
          </Button>

          <div className="my-5 flex items-center gap-3 text-xs uppercase text-slate-500">
            <span className="h-px flex-1 bg-slate-200" />
            or
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <form onSubmit={handleMagicLink} className="flex flex-col gap-3">
            <label htmlFor="email" className="text-sm font-medium text-slate-700">
              Email
            </label>
            <Input id="email" type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} disabled={isBusy} className="h-10 bg-white text-slate-900" />
            <Button type="submit" variant="primary" size="lg" className="w-full" disabled={isBusy || !email.trim()}>
              {status === "sending" && <Loader className="animate-spin" />}
              Email me a sign-in link
            </Button>
          </form>
        </>
      )}
    </div>
  );
}
