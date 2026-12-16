import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { TOOLS, type Tool } from "@/lib/tools";
import { cn } from "@/lib/utils";

export default function ToolFrame({ tool, children }: { tool: Tool; children: React.ReactNode }) {
  return (
    <div className="flex-1">
      <div className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/tools" className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg border border-line px-2.5 text-xs font-medium text-ink-2 transition-colors hover:border-brand-ink hover:text-ink sm:h-9">
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Semua Tools
            </Link>
            <span aria-hidden="true" className="text-line-strong">
              /
            </span>
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate text-sm font-bold text-ink">{tool.name}</span>
              <span className="hidden rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-ink-3 uppercase sm:inline-block">{tool.category}</span>
            </div>
          </div>
          <nav aria-label="Pindah tool" className="flex max-w-full items-center gap-1 overflow-x-auto pb-0.5">
            {TOOLS.map((item) => (
              <Link
                key={item.slug}
                href={`/tools/${item.slug}`}
                aria-current={item.slug === tool.slug ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-9 items-center rounded-md border px-2.5 text-[11px] whitespace-nowrap transition-colors",
                  item.slug === tool.slug ? "border-brand-line bg-brand-soft font-semibold text-brand-ink" : "border-transparent font-medium text-ink-2 hover:bg-canvas"
                )}
              >
                {item.name.replace(" PDF", "")}
              </Link>
            ))}
          </nav>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">{children}</div>
    </div>
  );
}
