"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

type UseCaseKey = "academic" | "business" | "legal";

type UseCase = {
  label: string;
  docKind: string;
  title: string;
  desc: string;
  questions: string[];
  tools: { slug: string; label: string }[];
};

// Example questions only: there is no real document behind these tabs, so no
// answers, figures, or quotes are shown.
const USE_CASES: Record<UseCaseKey, UseCase> = {
  academic: {
    label: "Mahasiswa & Riset",
    docKind: "Jurnal, slide kuliah, skripsi",
    title: "Ringkas jurnal, slide kuliah, dan skripsi tanpa kehilangan rujukan.",
    desc: "Tanyakan definisi, perbandingan teori, atau temuan utama dari puluhan halaman PDF, lalu langsung lompat ke halaman aslinya untuk sitasi tugas.",
    questions: ["Apa perbedaan utama dua teori yang dibahas di bab 2?", "Apa temuan utama penelitian ini?", "Ringkas metodologinya dalam lima poin."],
    tools: [
      { slug: "merge", label: "Gabung Bab PDF" },
      { slug: "split", label: "Pisah Referensi" },
      { slug: "compress", label: "Kompres Tugas" },
    ],
  },
  business: {
    label: "Laporan Bisnis",
    docKind: "Laporan tahunan, deck presentasi",
    title: "Tarik angka KPI dan tren keuangan tanpa membaca ulang seluruh laporan.",
    desc: "Cek pertumbuhan, margin, hingga rencana kuartal berikutnya dari laporan tahunan atau deck presentasi, lengkap dengan sumber halaman.",
    questions: ["Berapa pertumbuhan pendapatan tahun ini dibanding tahun lalu?", "Segmen mana yang paling besar kontribusinya?", "Apa saja risiko yang disebutkan manajemen?"],
    tools: [
      { slug: "compress", label: "Kompres Laporan" },
      { slug: "watermark", label: "Watermark Internal" },
      { slug: "split", label: "Ambil Ringkasan" },
    ],
  },
  legal: {
    label: "Kontrak & Legal",
    docKind: "Perjanjian, kontrak kerja sama",
    title: "Periksa klausul penting, tenggat, dan kewajiban tanpa terlewat.",
    desc: "Temukan pasal penalti, syarat pembatalan, atau ketentuan perpanjangan otomatis, lalu cek bunyi pasal aslinya langsung di halaman terkait.",
    questions: ["Berapa lama masa pemberitahuan untuk memutus kontrak?", "Apa sanksinya kalau pembayaran terlambat?", "Apakah kontrak ini diperpanjang otomatis?"],
    tools: [
      { slug: "watermark", label: "Tanda Rahasia" },
      { slug: "merge", label: "Gabung Lampiran" },
      { slug: "remove", label: "Hapus Halaman Kosong" },
    ],
  },
};

const KEYS: UseCaseKey[] = ["academic", "business", "legal"];

export default function UseCases() {
  const [active, setActive] = useState<UseCaseKey>("academic");
  const useCase = USE_CASES[active];

  return (
    <section aria-labelledby="skenario-title" className="mx-auto max-w-6xl border-b border-line px-4 py-16 sm:px-6 sm:py-20">
      <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="mb-1.5 font-mono text-[11px] font-semibold tracking-wider text-brand-ink uppercase">Skenario Penggunaan</p>
          <h2 id="skenario-title" className="text-2xl font-extrabold text-ink sm:text-[30px]">
            Dipakai untuk dokumen apa saja
          </h2>
        </div>
        <div className="inline-flex flex-wrap items-center gap-1 self-start rounded-xl border border-line bg-subtle p-1 md:self-auto">
          {KEYS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setActive(key)}
              aria-pressed={key === active}
              className={cn("min-h-9 rounded-lg px-3.5 text-xs transition-colors", key === active ? "bg-primary font-semibold text-primary-foreground" : "font-medium text-ink-2 hover:text-ink")}
            >
              {USE_CASES[key].label}
            </button>
          ))}
        </div>
      </div>

      <div aria-live="polite" className="grid grid-cols-1 items-center gap-7 rounded-2xl border border-line bg-surface p-5 shadow-[0_2px_12px_rgba(24,24,27,0.03)] sm:p-7 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-5">
          <div>
            <span className="rounded border border-brand-line bg-brand-soft px-2 py-0.5 font-mono text-[10px] tracking-wider text-brand-ink uppercase">{useCase.label}</span>
            <h3 className="mt-3 mb-2 text-xl leading-snug font-bold text-ink">{useCase.title}</h3>
            <p className="text-sm leading-relaxed text-ink-2">{useCase.desc}</p>
          </div>
          <div className="border-t border-line pt-4">
            <p className="mb-2.5 font-mono text-[10px] tracking-wider text-ink-3 uppercase">Alat yang sering dipakai</p>
            <div className="flex flex-wrap gap-1.5">
              {useCase.tools.map((tool) => (
                <Link
                  key={tool.slug}
                  href={`/tools/${tool.slug}`}
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-line bg-canvas px-3 text-xs font-medium text-ink transition-colors hover:border-brand-ink"
                >
                  {tool.label}
                  <ArrowUpRight className="size-3 text-brand-ink" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="space-y-3.5 rounded-xl border border-line bg-canvas p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
              <div className="flex min-w-0 items-center gap-2">
                <span className="rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[9px] font-bold text-brand-ink">PDF</span>
                <span className="truncate font-mono text-[11px] font-medium text-ink">{useCase.docKind}</span>
              </div>
              <span className="shrink-0 font-mono text-[10px] text-ink-3">Contoh pertanyaan</span>
            </div>
            {useCase.questions.map((question) => (
              <div key={question} className="flex justify-end">
                <div className="max-w-[85%] rounded-xl rounded-tr-sm border border-line bg-surface px-3.5 py-2 text-xs text-ink">{question}</div>
              </div>
            ))}
            <p className="text-xs leading-relaxed text-ink-2">
              Jawabannya diambil dari dokumenmu sendiri, dengan nomor halaman seperti{" "}
              <span className="rounded border border-brand-line bg-brand-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold text-brand-ink">hlm. 4</span> yang bisa diklik untuk membuka halamannya.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
