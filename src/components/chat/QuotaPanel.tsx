import { MAX_DOCUMENTS_PER_USER } from "@/lib/upload-limits";
import { cn } from "@/lib/utils";

function Meter({ label, used, max }: { label: string; used: number; max: number }) {
  const full = used >= max;
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-[11px]">
        <span className="font-medium text-ink-2">{label}</span>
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

export default function QuotaPanel({ used, loading }: { used: number; loading: boolean }) {
  return (
    <div className="space-y-3 rounded-xl border border-line bg-canvas p-3">
      {loading ? <div className="h-7 animate-pulse rounded bg-subtle" /> : <Meter label="Kuota Dokumen" used={used} max={MAX_DOCUMENTS_PER_USER} />}
    </div>
  );
}
