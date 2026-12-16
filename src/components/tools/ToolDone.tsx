"use client";

import { Check, Download } from "lucide-react";
import { downloadBlob, type ToolResult } from "@/hooks/useToolRun";
import { formatFileSize } from "@/lib/format-file-size";

export default function ToolDone({ result, onReset, children }: { result: ToolResult; onReset: () => void; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-lg py-10">
      <div className="rounded-2xl border border-line bg-surface p-7 text-center shadow-[0_2px_12px_rgba(24,24,27,0.03)]">
        <div aria-hidden="true" className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl border border-success-line bg-success-soft text-success">
          <Check className="size-6" />
        </div>
        <h1 className="mb-1 text-xl font-extrabold text-ink">Dokumen Siap Diunduh</h1>
        <p aria-live="polite" className="mb-5 text-sm text-ink-2">
          {result.summary}
        </p>

        {children}

        <div className="mb-6 flex items-center gap-3 rounded-xl border border-line bg-canvas p-3.5 text-left">
          <span className="rounded-md border border-brand-line bg-brand-soft px-2 py-1 font-mono text-[10px] font-bold text-brand-ink uppercase">{result.fileName.split(".").pop()}</span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-ink">{result.fileName}</p>
            <p className="font-mono text-[11px] text-ink-3">{formatFileSize(result.blob.size)} &middot; Siap diunduh</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => downloadBlob(result.blob, result.fileName)}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
        >
          <Download className="size-4" aria-hidden="true" />
          Unduh Hasil
        </button>

        <button type="button" onClick={onReset} className="mt-4 min-h-11 text-sm font-medium text-ink-2 transition-colors hover:text-brand-ink">
          Proses file lain &rarr;
        </button>
      </div>
    </div>
  );
}
