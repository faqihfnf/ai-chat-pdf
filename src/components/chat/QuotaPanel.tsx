"use client";

import { useQuery } from "@tanstack/react-query";
import { MAX_DOCUMENTS_PER_USER } from "@/lib/upload-limits";
import { cn } from "@/lib/utils";

type Usage = { questionsUsed: number; questionsMax: number };

/** Questions asked in the last 24 hours. Refreshed after every answer (see ChatPanel). */
export function useUsage({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ["usage"],
    enabled,
    queryFn: async (): Promise<Usage> => {
      const res = await fetch("/api/usage");
      if (!res.ok) throw new Error("Kuota gagal dimuat");
      return res.json();
    },
  });
}

export function QuotaMeter({ label, hint, used, max }: { label: string; hint?: string; used: number; max: number }) {
  const full = used >= max;
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px]">
        <span className="font-medium text-ink-2">
          {label}
          {hint && <span className="font-normal text-ink-3"> {hint}</span>}
        </span>
        <span className={cn("font-mono font-semibold", full ? "text-danger" : "text-ink")}>
          {used} / {max}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-subtle">
        <div className={cn("h-full rounded-full", full ? "bg-danger" : "bg-brand")} style={{ width: `${Math.min(used / max, 1) * 100}%` }} />
      </div>
    </div>
  );
}

const Placeholder = () => <div className="h-7 animate-pulse rounded bg-subtle" />;

export default function QuotaPanel({ used, loading }: { used: number; loading: boolean }) {
  const usage = useUsage();
  return (
    <div className="space-y-3 rounded-xl border border-line bg-canvas p-3">
      {loading ? <Placeholder /> : <QuotaMeter label="Kuota Dokumen" used={used} max={MAX_DOCUMENTS_PER_USER} />}
      {usage.isLoading ? (
        <Placeholder />
      ) : usage.data ? (
        <QuotaMeter label="Pertanyaan" hint="(24 jam)" used={usage.data.questionsUsed} max={usage.data.questionsMax} />
      ) : (
        <p className="text-[11px] text-ink-3">Kuota pertanyaan gagal dimuat.</p>
      )}
    </div>
  );
}
