import Link from "next/link";
import { ArrowRight, UploadCloud } from "lucide-react";
import { TOOLS } from "@/lib/tools";
import { MAX_DOCUMENTS_PER_USER, MAX_MESSAGES_PER_DAY } from "@/lib/upload-limits";

export default function ClosingCta() {
  return (
    <section aria-labelledby="mulai-title" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <div className="flex flex-col justify-between gap-6 rounded-2xl border border-line bg-surface p-7 sm:p-10 lg:flex-row lg:items-center">
        <div className="max-w-xl">
          <p className="mb-1.5 font-mono text-[11px] font-semibold tracking-wider text-brand-ink uppercase">Mulai Sekarang</p>
          <h2 id="mulai-title" className="mb-2 text-2xl leading-tight font-extrabold text-ink sm:text-[28px]">
            Siap baca dan olah PDF jauh lebih cepat?
          </h2>
          <p className="text-sm text-ink-2">
            Gratis: simpan sampai {MAX_DOCUMENTS_PER_USER} dokumen, {MAX_MESSAGES_PER_DAY} pertanyaan per hari. Tidak perlu instal aplikasi tambahan.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <a href="#unggah" className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover">
            <UploadCloud className="size-4" aria-hidden="true" />
            Unggah PDF Pertama
          </a>
          <Link href="/tools" className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-canvas px-5 text-sm font-semibold text-ink transition-colors hover:border-brand-ink">
            Jelajahi {TOOLS.length} Tools
            <ArrowRight className="size-4 text-brand-ink" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
