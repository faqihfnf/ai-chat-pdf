"use client";

import { FormEvent, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Loader, MailCheck } from "lucide-react";
import { LogoMark } from "@/components/layout/Logo";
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
  const [error, setError] = useState<string | null>(hasError ? "Gagal masuk, atau link-nya sudah kedaluwarsa. Coba lagi." : null);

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
      setError(error.message ?? "Tidak bisa membuka login Google. Coba lagi.");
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
      setError(error.message ?? "Link masuk gagal dikirim. Coba lagi.");
      setStatus("idle");
      return;
    }
    setStatus("sent");
  }

  const isBusy = status === "sending" || isGoogleLoading;

  return (
    <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 shadow-[0_2px_12px_rgba(24,24,27,0.03)]">
      <div className="mb-6 flex flex-col items-center text-center">
        <LogoMark className="size-10" />
        <h1 className="mt-3 text-2xl font-extrabold text-ink">Masuk ke Pedeef</h1>
        <p className="mt-1 text-sm text-ink-2">Dokumen dan riwayat chat-mu tersimpan di akunmu.</p>
      </div>

      {error && (
        <p role="alert" className="mb-4 rounded-lg border border-danger-line bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
          {error}
        </p>
      )}

      {status === "sent" ? (
        <div className="flex flex-col items-center gap-3 text-center" aria-live="polite">
          <MailCheck className="size-10 text-brand-ink" aria-hidden="true" />
          <p className="text-sm text-ink">
            Link masuk sudah dikirim ke <strong className="break-all">{email.trim()}</strong>. Buka link itu di perangkat ini dalam 10 menit.
          </p>
          <Button variant="ghost" onClick={() => setStatus("idle")}>
            Pakai email lain
          </Button>
        </div>
      ) : (
        <>
          <Button variant="outline" className="w-full" onClick={handleGoogle} disabled={isBusy}>
            {isGoogleLoading ? <Loader className="animate-spin" aria-hidden="true" /> : <Image src="/google.svg" width={18} height={18} alt="" />}
            Lanjut dengan Google
          </Button>

          <div className="my-5 flex items-center gap-3 text-xs text-ink-2">
            <span className="h-px flex-1 bg-line" />
            atau pakai email
            <span className="h-px flex-1 bg-line" />
          </div>

          <form onSubmit={handleMagicLink} className="flex flex-col gap-3">
            <label htmlFor="email" className="text-xs font-semibold text-ink">
              Email
            </label>
            <Input id="email" type="email" required autoComplete="email" placeholder="email@contoh.com" value={email} onChange={(e) => setEmail(e.target.value)} disabled={isBusy} className="h-11 rounded-xl bg-surface text-ink" />
            <Button type="submit" className="w-full" disabled={isBusy || !email.trim()}>
              {status === "sending" && <Loader className="animate-spin" aria-hidden="true" />}
              Kirim link masuk
            </Button>
          </form>
          <p className="mt-5 text-center text-[11px] leading-relaxed text-ink-3">
            Dengan masuk, kamu setuju dengan{" "}
            <Link href="/ketentuan" className="font-medium text-brand-ink underline underline-offset-2">
              Ketentuan Layanan
            </Link>{" "}
            dan{" "}
            <Link href="/privasi" className="font-medium text-brand-ink underline underline-offset-2">
              Kebijakan Privasi
            </Link>
            .
          </p>
        </>
      )}
    </div>
  );
}
