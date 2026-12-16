"use client";

import Link from "next/link";
import { FilePlus2, Loader, UploadCloud } from "lucide-react";
import { useDropzone } from "react-dropzone";
import { toast } from "sonner";
import { useChats } from "@/hooks/useChats";
import { dropRejectionMessage, useUploadPdf } from "@/hooks/useUploadPdf";
import { MAX_DOCUMENTS_PER_USER, MAX_MESSAGES_PER_DAY, MAX_PARSE_PAGES, MAX_PDF_SIZE_BYTES, MAX_PDF_SIZE_MB } from "@/lib/upload-limits";
import { cn } from "@/lib/utils";
import { SidebarToggle } from "./ChatShell";

// /chat without a document: the place to upload one.
export default function ChatHome() {
  const chats = useChats();
  const { upload, isPending, stage } = useUploadPdf();
  const used = chats.data?.length ?? 0;
  const atLimit = used >= MAX_DOCUMENTS_PER_USER;

  const { getRootProps, getInputProps, open, isDragActive } = useDropzone({
    accept: { "application/pdf": [".pdf"] },
    maxFiles: 1,
    maxSize: MAX_PDF_SIZE_BYTES,
    noClick: true,
    noKeyboard: true,
    disabled: atLimit || isPending,
    onDropAccepted: ([file]) => upload(file),
    onDropRejected: (rejections) => toast.error(dropRejectionMessage(rejections)),
  });

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <div className="flex items-center gap-2 border-b border-line bg-surface px-2 py-1.5 sm:px-3">
        <SidebarToggle />
        <span className="text-sm font-semibold text-ink">Chat PDF</span>
        {used > 0 && <span className="font-mono text-[11px] text-ink-3 lg:hidden">({used} dokumen)</span>}
      </div>

      <div className="hero-dot-grid flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-xl">
          <h1 className="mb-2 text-center text-2xl font-extrabold text-ink sm:text-3xl">Unggah PDF untuk mulai bertanya</h1>
          <p className="mx-auto mb-6 max-w-md text-center text-sm leading-relaxed text-ink-2">Pedeef membaca isi dokumenmu, lalu menjawab pertanyaan dengan menyebut halaman sumbernya.</p>

          <div className="rounded-2xl border border-line bg-surface p-3.5 shadow-[0_2px_12px_rgba(24,24,27,0.03)] sm:p-4">
            {atLimit ? (
              <div className="rounded-xl border border-dashed border-line-strong px-6 py-10 text-center">
                <p className="mb-1 text-base font-bold text-ink">Kuota dokumen sudah penuh</p>
                <p className="mx-auto max-w-sm text-sm text-ink-2">
                  Kamu sudah menyimpan {MAX_DOCUMENTS_PER_USER} dokumen. Hapus salah satu dari daftar dokumen untuk mengunggah yang baru.
                </p>
              </div>
            ) : (
              <div
                {...getRootProps()}
                className={cn(
                  "flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors",
                  isDragActive ? "border-brand bg-brand-soft" : "border-line-strong hover:border-brand hover:bg-brand-soft/60"
                )}
              >
                <input {...getInputProps()} aria-label="Pilih file PDF" />
                <div aria-hidden="true" className="mb-4 flex size-11 items-center justify-center rounded-xl border border-brand-line bg-brand-soft text-brand-ink">
                  {isPending ? <Loader className="size-5 animate-spin" /> : <UploadCloud className="size-5" />}
                </div>
                {isPending ? (
                  <p role="status" className="text-base font-bold text-ink">
                    {stage === "processing" ? "Menyiapkan dokumen untuk dibaca…" : "Mengunggah file…"}
                  </p>
                ) : (
                  <>
                    <p className="mb-1 text-base font-bold text-ink">{isDragActive ? "Lepaskan untuk mengunggah" : "Seret file PDF ke sini"}</p>
                    <p className="mb-5 text-xs text-ink-2">
                      Maksimal {MAX_PDF_SIZE_MB} MB dan {MAX_PARSE_PAGES} halaman
                    </p>
                    <button type="button" onClick={open} className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover">
                      <FilePlus2 className="size-4" aria-hidden="true" />
                      Pilih File PDF
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <p className="mt-4 text-center text-xs text-ink-3">
            Gratis: simpan sampai {MAX_DOCUMENTS_PER_USER} dokumen, {MAX_MESSAGES_PER_DAY} pertanyaan per hari. File terlalu besar?{" "}
            <Link href="/tools/compress" className="font-medium text-brand-ink underline-offset-2 hover:underline">
              Kompres dulu
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
