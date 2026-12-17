import { AlertTriangle, CircleCheck, FileText, Info, Loader, Lock, LockOpen } from "lucide-react";
import { formatFileSize } from "@/lib/format-file-size";
import { cn } from "@/lib/utils";

export type FileStatus = {
  tone: "loading" | "locked" | "unlocked" | "ready" | "info" | "error";
  title: string;
  text: string;
};

const tones = {
  loading: { icon: Loader, box: "border-line bg-canvas text-ink-2", spin: true },
  locked: { icon: Lock, box: "border-brand-line bg-brand-soft text-brand-ink", spin: false },
  unlocked: { icon: LockOpen, box: "border-success-line bg-success-soft text-success", spin: false },
  ready: { icon: CircleCheck, box: "border-success-line bg-success-soft text-success", spin: false },
  info: { icon: Info, box: "border-line bg-canvas text-ink", spin: false },
  error: { icon: AlertTriangle, box: "border-danger-line bg-danger-soft text-danger", spin: false },
};

// Canvas for tools that act on the whole file (protect, unlock, metadata, flatten), where page thumbnails add nothing.
export default function FileStatusCard({ file, pageCount, status, children }: { file: File; pageCount?: number; status?: FileStatus; children?: React.ReactNode }) {
  const tone = status && tones[status.tone];
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-xl border border-line bg-canvas p-3.5">
        <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-ink-2">
          <FileText className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-ink">{file.name}</p>
          <p className="font-mono text-[11px] text-ink-3">
            {pageCount ? `${pageCount} halaman · ` : ""}
            {formatFileSize(file.size)}
          </p>
        </div>
      </div>

      {status && tone && (
        <div role={status.tone === "error" ? "alert" : "status"} className={cn("flex gap-3 rounded-xl border p-4", tone.box)}>
          <tone.icon className={cn("mt-0.5 size-5 shrink-0", tone.spin && "animate-spin")} aria-hidden="true" />
          <div>
            <p className="text-sm font-bold">{status.title}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-2">{status.text}</p>
          </div>
        </div>
      )}

      {children}
    </div>
  );
}
