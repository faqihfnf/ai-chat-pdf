"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Pause, Play } from "lucide-react";
import { MAX_PDF_SIZE_MB } from "@/lib/upload-limits";
import { cn } from "@/lib/utils";

type Step = 1 | 2 | 3;
const STEPS: { n: Step; tab: string }[] = [
  { n: 1, tab: "01 Unggah" },
  { n: 2, tab: "02 Indeks" },
  { n: 3, tab: "03 Tanya" },
];
const STEP_MS = 3400;

function subscribeReducedMotion(callback: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false
  );
}

function StepCard({ n, step, title, children, visual }: { n: Step; step: Step; title: string; children: React.ReactNode; visual: React.ReactNode }) {
  return (
    <div className={cn("flow-step-card flex flex-col justify-between rounded-2xl border bg-surface p-5 transition-[border-color,box-shadow] duration-300", n === step ? "is-active border-brand shadow-[0_6px_24px_rgba(234,88,12,0.08)]" : "border-line")}>
      <div aria-hidden="true" className="relative mb-5 h-36 overflow-hidden rounded-xl border border-line bg-canvas">
        {visual}
      </div>
      <div>
        <div className="mb-1.5 flex items-center gap-2">
          <span className="font-mono text-[11px] font-bold text-brand-ink md:hidden">0{n}</span>
          <h3 className="text-base font-bold text-ink">{title}</h3>
        </div>
        <p className="text-sm leading-relaxed text-ink-2">{children}</p>
      </div>
    </div>
  );
}

export default function HowItWorks() {
  const reducedMotion = usePrefersReducedMotion();
  const [step, setStep] = useState<Step>(1);
  const [userPaused, setUserPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const playing = !userPaused && !reducedMotion;

  useEffect(() => {
    if (!playing || hovered) return;
    const id = setInterval(() => setStep((current) => (current >= 3 ? 1 : ((current + 1) as Step))), STEP_MS);
    return () => clearInterval(id);
  }, [playing, hovered, step]);

  return (
    <section aria-labelledby="cara-title" className={cn("mx-auto max-w-6xl border-b border-line px-4 py-16 sm:px-6 sm:py-20", !playing && "flow-paused")}>
      <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-1.5 font-mono text-[11px] font-semibold tracking-wider text-brand-ink uppercase">Alur Kerja</p>
          <h2 id="cara-title" className="text-2xl font-extrabold text-ink sm:text-[30px]">
            Cara kerjanya
          </h2>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-subtle p-1">
            {STEPS.map(({ n, tab }) => (
              <button
                key={n}
                type="button"
                onClick={() => setStep(n)}
                aria-pressed={n === step}
                className={cn("min-h-9 rounded-lg px-3 font-mono text-[11px] transition-colors", n === step ? "bg-primary font-semibold text-primary-foreground" : "font-medium text-ink-2 hover:text-ink")}
              >
                {tab}
              </button>
            ))}
          </div>
          {!reducedMotion && (
            <button
              type="button"
              onClick={() => setUserPaused((paused) => !paused)}
              aria-label={userPaused ? "Putar animasi" : "Jeda animasi"}
              title={userPaused ? "Putar animasi" : "Jeda animasi"}
              className="flex size-11 items-center justify-center rounded-xl border border-line bg-surface text-ink-2 transition-colors hover:border-brand-ink hover:text-ink"
            >
              {userPaused ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
            </button>
          )}
        </div>
      </div>

      <div aria-hidden="true" className="mb-5 hidden items-center px-2 md:flex">
        {STEPS.map(({ n }) => (
          <div key={n} className={cn("flex items-center", n < 3 && "flex-1")}>
            <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold transition-colors", n <= step ? "bg-primary text-primary-foreground" : "border border-line bg-surface text-ink-3")}>{n}</span>
            {n < 3 && (
              <div className="mx-3 h-0.5 flex-1 overflow-hidden rounded-full bg-line">
                <div className="h-full bg-brand transition-[width] duration-500 ease-out" style={{ width: step > n ? "100%" : "0%" }} />
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
        <StepCard
          n={1}
          step={step}
          title="Unggah PDF"
          visual={
            <div className="flex h-full flex-col items-center justify-center p-4">
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line-strong">
                <div className="anim-doc-float flex items-center gap-2 rounded-lg border border-brand-line bg-surface px-3 py-2 shadow-sm">
                  <span className="rounded bg-brand-soft px-1.5 py-0.5 font-mono text-[9px] font-bold text-brand-ink">PDF</span>
                  <span className="font-mono text-[10px] font-medium text-ink">Laporan_2025.pdf</span>
                </div>
                <span className="font-mono text-[10px] text-ink-3">2,4 MB &middot; Tarik atau pilih file</span>
              </div>
            </div>
          }
        >
          Laporan, materi kuliah, kontrak, atau hasil scan. Maksimal {MAX_PDF_SIZE_MB} MB langsung dari perangkatmu.
        </StepCard>

        <StepCard
          n={2}
          step={step}
          title="Pedeef membaca setiap halaman"
          visual={
            <div className="flex h-full items-center justify-center p-4">
              <div className="relative w-40 overflow-hidden rounded-lg border border-line bg-surface p-3 shadow-sm">
                <div className="anim-scan-beam absolute inset-x-0 top-2 h-0.5 bg-brand opacity-0 shadow-[0_0_8px_rgba(234,88,12,0.65)]" />
                <div className="mb-2 flex items-center justify-between">
                  <div className="h-1.5 w-12 rounded-full bg-ink/70" />
                  <span className="font-mono text-[9px] font-semibold text-brand-ink">OCR + AI</span>
                </div>
                <div className="space-y-1.5">
                  <div className="h-1.5 w-full rounded-full bg-line" />
                  <div className="h-1.5 w-10/12 rounded-full bg-brand-line" />
                  <div className="h-1.5 w-full rounded-full bg-line" />
                  <div className="grid grid-cols-3 gap-1 pt-1">
                    <div className="h-3 rounded bg-subtle" />
                    <div className="h-3 rounded border border-brand-line bg-brand-soft" />
                    <div className="h-3 rounded bg-subtle" />
                  </div>
                </div>
              </div>
              <span className="absolute right-2.5 bottom-2 rounded border border-brand-line bg-brand-soft px-1.5 py-0.5 font-mono text-[9px] text-brand-ink">15 hlm terindeks</span>
            </div>
          }
        >
          Teks, tabel, dan tulisan di gambar dibaca lalu diindeks per halaman, jadi setiap jawaban tahu sumbernya.
        </StepCard>

        <StepCard
          n={3}
          step={step}
          title="Tanya, lalu cek sumbernya"
          visual={
            <div className="flex h-full flex-col justify-center gap-2 p-3.5">
              <div className="self-end rounded-lg rounded-tr-sm border border-line bg-surface px-2.5 py-1.5 text-[10px] text-ink">Apa beda keputusan sebagai ilmu dan seni?</div>
              <div className="rounded-lg rounded-tl-sm border border-brand-line bg-surface px-3 py-2 text-[10px] leading-relaxed text-ink-2">
                Sebagai <strong className="text-ink">ilmu</strong>, keputusan diambil secara sistematis dan terukur.
                <span className="anim-cite-blink ml-1 inline-block rounded border border-brand-line bg-brand-soft px-1.5 py-0.5 font-mono text-[9px] font-semibold text-brand-ink">hlm. 9</span>
              </div>
            </div>
          }
        >
          Bahasa Indonesia atau Inggris. Klik nomor halaman untuk langsung melihat sorotan kutipan aslinya.
        </StepCard>
      </div>
    </section>
  );
}
