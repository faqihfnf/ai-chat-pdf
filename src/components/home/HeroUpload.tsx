"use client";

import { FormEvent, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { FilePlus2, Loader, UploadCloud } from "lucide-react";
import { useDropzone } from "react-dropzone";
import { dropRejectionMessage, useUploadPdf } from "@/hooks/useUploadPdf";
import { authClient } from "@/lib/auth-client";
import { formatFileSize } from "@/lib/format-file-size";
import { clearPendingUpload, savePendingUpload } from "@/lib/pending-upload";
import { MAX_DOCUMENTS_PER_USER, MAX_MESSAGES_PER_DAY, MAX_PDF_SIZE_BYTES, MAX_PDF_SIZE_MB } from "@/lib/upload-limits";
import { cn } from "@/lib/utils";

// After sign-in the chat page looks for the saved file and uploads it.
const RESUME_URL = "/chat?lanjut=1";
const RESUME_ERROR_URL = `/sign-in?callbackURL=${encodeURIComponent(RESUME_URL)}&error=1`;

type Step = "idle" | "auth" | "uploading";
type MailStatus = "idle" | "sending" | "sent";

function FileStrip({ file, action }: { file: File; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
      <div className="flex min-w-0 items-center gap-3">
        <div aria-hidden="true" className="flex h-11 w-10 shrink-0 flex-col items-center justify-end rounded-lg border border-line bg-canvas pb-1.5">
          <span className="font-mono text-[10px] font-bold tracking-tight text-danger">PDF</span>
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-ink sm:text-[15px]">{file.name}</p>
          <p className="text-xs font-medium text-success">{formatFileSize(file.size)} &middot; siap diunggah</p>
        </div>
      </div>
      {action}
    </div>
  );
}

export default function HeroUpload() {
  const { data: session } = authClient.useSession();
  const { upload, stage } = useUploadPdf();
  const [step, setStep] = useState<Step>("idle");
  const [file, setFile] = useState<File | null>(null);
  const [dropError, setDropError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [mailStatus, setMailStatus] = useState<MailStatus>("idle");
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  function startUpload(picked: File) {
    setStep("uploading");
    upload(picked, { onError: () => setStep("idle") });
  }

  function accept(picked: File) {
    setDropError(null);
    setFile(picked);
    if (session) {
      startUpload(picked);
      return;
    }
    setStep("auth");
    savePendingUpload(picked).catch((error) => console.error("Could not keep the file for after sign-in", error));
  }

  function reset() {
    clearPendingUpload();
    setFile(null);
    setStep("idle");
    setMailStatus("idle");
    setAuthError(null);
  }

  const { getRootProps, getInputProps, open, isDragActive } = useDropzone({
    accept: { "application/pdf": [".pdf"] },
    maxFiles: 1,
    maxSize: MAX_PDF_SIZE_BYTES,
    noClick: true,
    noKeyboard: true,
    onDropAccepted: (files) => accept(files[0]),
    onDropRejected: (rejections) => setDropError(dropRejectionMessage(rejections)),
  });

  async function handleGoogle() {
    setAuthError(null);
    setIsGoogleLoading(true);
    const { error } = await authClient.signIn.social({ provider: "google", callbackURL: RESUME_URL, errorCallbackURL: RESUME_ERROR_URL });
    // On success the browser is on its way to Google, so only errors land here.
    if (error) {
      setAuthError(error.message ?? "Tidak bisa membuka login Google. Coba lagi.");
      setIsGoogleLoading(false);
    }
  }

  async function handleMagicLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError(null);
    setMailStatus("sending");
    const { error } = await authClient.signIn.magicLink({ email: email.trim(), callbackURL: RESUME_URL, errorCallbackURL: RESUME_ERROR_URL });
    if (error) {
      setAuthError(error.message ?? "Link masuk gagal dikirim. Coba lagi.");
      setMailStatus("idle");
      return;
    }
    setMailStatus("sent");
  }

  const isBusy = mailStatus === "sending" || isGoogleLoading;
  const changeButton = (
    <button type="button" onClick={reset} className="h-11 shrink-0 rounded-lg border border-line px-3.5 text-xs font-semibold text-ink transition-colors hover:border-ink sm:h-9">
      Ganti
    </button>
  );

  return (
    <div className="mx-auto max-w-[640px] text-left">
      {step === "idle" && (
        <div className="rounded-2xl border border-line bg-surface p-3 shadow-[0_2px_12px_rgba(24,24,27,0.03)] sm:p-4">
          <div
            {...getRootProps()}
            className={cn(
              "flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-9 text-center transition-colors sm:py-10",
              isDragActive ? "border-brand bg-brand-soft" : "border-line-strong hover:border-brand hover:bg-brand-soft/60"
            )}
          >
            <input {...getInputProps()} aria-label="Pilih file PDF" />
            <div aria-hidden="true" className="mb-4 flex size-11 items-center justify-center rounded-xl border border-brand-line bg-brand-soft text-brand-ink">
              <UploadCloud className="size-5" />
            </div>
            <p className="mb-1 text-base font-bold text-ink">{isDragActive ? "Lepaskan untuk memilih file ini" : "Pilih file PDF atau tarik ke sini"}</p>
            <p className="mb-5 text-xs text-ink-2">Maksimal {MAX_PDF_SIZE_MB} MB &bull; Laporan, materi kuliah, kontrak, atau hasil scan</p>
            <button type="button" onClick={open} className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover">
              <FilePlus2 className="size-4" aria-hidden="true" />
              Pilih File PDF
            </button>
          </div>
          {dropError && (
            <p role="alert" className="mt-3 rounded-lg border border-danger-line bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
              {dropError}{" "}
              {dropError.includes("MB") && (
                <Link href="/tools/compress" className="font-semibold underline underline-offset-2">
                  Kecilkan dulu dengan Kompres PDF
                </Link>
              )}
            </p>
          )}
        </div>
      )}

      {step === "auth" && file && (
        <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_2px_12px_rgba(24,24,27,0.03)]">
          <FileStrip file={file} action={changeButton} />
          <div className="p-5 sm:p-6">
            {mailStatus === "sent" ? (
              <div aria-live="polite" className="rounded-xl border border-brand-line bg-brand-soft p-4">
                <p className="text-sm text-ink">
                  Link masuk sudah dikirim ke <strong className="break-all font-mono text-[13px]">{email.trim()}</strong>. Buka link itu di browser ini dalam 10 menit, lalu file langsung diunggah.
                </p>
                <button type="button" onClick={() => setMailStatus("idle")} className="mt-2 min-h-11 text-sm font-semibold text-brand-ink hover:underline">
                  Pakai email lain
                </button>
              </div>
            ) : (
              <>
                <h2 className="mb-1 text-lg font-bold text-ink">Satu langkah lagi: masuk dulu</h2>
                <p className="mb-5 text-[13px] leading-relaxed text-ink-2">Supaya dokumenmu tersimpan dan hanya bisa dibuka olehmu. Setelah masuk, file langsung diunggah.</p>

                {authError && (
                  <p role="alert" className="mb-4 rounded-lg border border-danger-line bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
                    {authError}
                  </p>
                )}

                <button
                  type="button"
                  onClick={handleGoogle}
                  disabled={isBusy}
                  className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-line bg-surface text-sm font-semibold text-ink transition-colors hover:bg-canvas disabled:opacity-60"
                >
                  {isGoogleLoading ? <Loader className="size-4 animate-spin" aria-hidden="true" /> : <Image src="/google.svg" width={18} height={18} alt="" />}
                  Lanjut dengan Google
                </button>

                <div className="relative my-5 flex items-center justify-center">
                  <div className="absolute inset-x-0 border-t border-line" />
                  <span className="relative bg-surface px-3 text-xs text-ink-2">atau pakai email</span>
                </div>

                <form onSubmit={handleMagicLink} className="flex flex-col gap-2">
                  <label htmlFor="hero-email" className="text-xs font-semibold text-ink">
                    Email
                  </label>
                  <div className="flex flex-col gap-2.5 sm:flex-row">
                    <input
                      id="hero-email"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="email@contoh.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={isBusy}
                      className="h-11 flex-1 rounded-xl border border-line bg-surface px-3.5 text-sm text-ink placeholder:text-ink-3 focus:border-brand-ink"
                    />
                    <button type="submit" disabled={isBusy || !email.trim()} className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-60">
                      {mailStatus === "sending" && <Loader className="size-4 animate-spin" aria-hidden="true" />}
                      Kirim link masuk
                    </button>
                  </div>
                </form>
                <p className="mt-3 text-[11px] leading-relaxed text-ink-3">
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
        </div>
      )}

      {step === "uploading" && file && (
        <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_2px_12px_rgba(24,24,27,0.03)]">
          <FileStrip file={file} />
          <div aria-live="polite" className="flex items-center justify-center gap-2.5 p-7 text-sm font-medium text-ink">
            <Loader className="size-4 animate-spin text-brand-ink" aria-hidden="true" />
            {stage === "processing" ? "Menyiapkan dokumen untuk dibaca…" : "Mengunggah file…"}
          </div>
        </div>
      )}

      <p className="mt-3.5 text-center text-xs text-ink-3">
        Gratis: simpan sampai {MAX_DOCUMENTS_PER_USER} dokumen, {MAX_MESSAGES_PER_DAY} pertanyaan per hari. Tanpa kartu kredit.
      </p>
    </div>
  );
}
