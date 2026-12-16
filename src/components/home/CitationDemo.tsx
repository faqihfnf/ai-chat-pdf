"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

type Page = 3 | 5;

// An invented office policy, labelled as an example on the page. Not real user data.
const PAGE_HEADINGS: Record<Page, string> = { 3: "Jadwal kerja dari rumah", 5: "Cara mengajukan" };
const TOTAL_PAGES = 12;

function Bars({ active, widths }: { active: boolean; widths: [string, string] }) {
  return (
    <div className={cn("space-y-1.5 rounded-md border p-2 transition-colors duration-200", active ? "border-brand-line bg-brand-soft" : "border-transparent")}>
      <div className={cn("h-1.5 rounded-full", widths[0], active ? "bg-[#FB923C]" : "bg-line")} />
      <div className={cn("h-1.5 rounded-full", widths[1], active ? "bg-[#FDBA74]" : "bg-line")} />
    </div>
  );
}

function CiteChip({ page, active, onSelect }: { page: Page; active: boolean; onSelect: (page: Page) => void }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(page)}
      aria-pressed={active}
      aria-label={`Buka halaman ${page}`}
      className={cn(
        "ml-1 inline-flex min-h-7 items-center rounded border px-1.5 font-mono text-[11px] font-semibold transition-colors",
        active ? "border-brand-line bg-brand-soft text-brand-ink" : "border-line bg-subtle text-ink-2 hover:border-brand-ink"
      )}
    >
      hlm. {page}
    </button>
  );
}

export default function CitationDemo() {
  const [page, setPage] = useState<Page>(3);

  return (
    <section aria-labelledby="sumber-title" className="mx-auto max-w-6xl border-b border-line px-4 py-16 sm:px-6 sm:py-20">
      <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-5">
          <h2 id="sumber-title" className="mb-4 text-[28px] leading-[1.12] font-extrabold text-ink sm:text-[34px]">
            Setiap jawaban menyebut sumbernya.
          </h2>
          <p className="text-[15px] leading-relaxed text-ink-2">
            Klik nomor halaman di jawaban, halaman itu langsung terbuka dengan bagian yang dikutip disorot. Kalau jawabannya tidak ada di dokumen, Pedeef bilang tidak tahu.
          </p>
        </div>

        <div className="lg:col-span-7">
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-line bg-surface p-3.5 shadow-[0_2px_12px_rgba(24,24,27,0.03)] sm:grid-cols-2 sm:p-4">
            <p className="font-mono text-[10px] tracking-wider text-ink-3 uppercase sm:col-span-2">Contoh ilustrasi</p>
            <div className="flex flex-col justify-center rounded-xl bg-subtle p-3.5">
              <div className="rounded-lg border border-line bg-surface p-4 shadow-sm">
                <p aria-live="polite" className="mb-1.5 font-mono text-[11px] text-ink-3">
                  Halaman {page} dari {TOTAL_PAGES}
                </p>
                <p className="mb-3 text-xs leading-snug font-bold text-ink">{PAGE_HEADINGS[page]}</p>
                <div className="space-y-2" aria-hidden="true">
                  <div className="h-1.5 w-11/12 rounded-full bg-line" />
                  <Bars active={page === 3} widths={["w-full", "w-4/5"]} />
                  <Bars active={page === 5} widths={["w-10/12", "w-2/3"]} />
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-center space-y-3.5 p-1 sm:p-2">
              <div className="self-end rounded-xl rounded-tr-sm bg-subtle px-3 py-2 text-xs text-ink">Berapa hari boleh kerja dari rumah, dan bagaimana cara mengajukannya?</div>
              <div className="space-y-2.5 text-xs leading-relaxed text-ink-2">
                <p>
                  Karyawan boleh kerja dari rumah <strong className="text-ink">maksimal dua hari per minggu</strong>, di luar hari rapat tim.
                  <CiteChip page={3} active={page === 3} onSelect={setPage} />
                </p>
                <p>
                  Pengajuan dikirim ke <strong className="text-ink">atasan langsung</strong> paling lambat satu hari kerja sebelumnya.
                  <CiteChip page={5} active={page === 5} onSelect={setPage} />
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
