"use client";

import { useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { TOOL_CATEGORIES, TOOLS, UPCOMING_TOOLS, type ToolCategory } from "@/lib/tools";
import { cn } from "@/lib/utils";

type Filter = "Semua" | ToolCategory;

export default function ToolsDirectory() {
  const [category, setCategory] = useState<Filter>("Semua");
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const matches = (tool: { name: string; desc: string; category: ToolCategory }) => (category === "Semua" || tool.category === category) && (!q || tool.name.toLowerCase().includes(q) || tool.desc.toLowerCase().includes(q));
  const list = TOOLS.filter(matches);
  const upcoming = UPCOMING_TOOLS.filter(matches);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      <div className="mb-7">
        <h1 className="mb-1.5 text-3xl font-extrabold text-ink">Koleksi PDF Tools</h1>
        <p className="text-sm text-ink-2">Semua utilitas yang kamu butuhkan untuk mengatur, mengompres, dan mengonversi PDF.</p>
        <p className="mt-2 font-mono text-[11px] text-ink-3">
          {TOOLS.length} Aktif &bull; {UPCOMING_TOOLS.length} Segera
        </p>
      </div>

      <div className="mb-7 flex flex-col justify-between gap-4 border-b border-line pb-4 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["Semua", ...TOOL_CATEGORIES] as Filter[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              aria-pressed={item === category}
              className={cn("min-h-9 rounded-md px-3 text-xs transition-colors", item === category ? "bg-primary font-semibold text-primary-foreground" : "font-medium text-ink-2 hover:bg-subtle")}
            >
              {item}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <label htmlFor="tools-search" className="sr-only">
            Cari tool
          </label>
          <Search className="absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-ink-3" aria-hidden="true" />
          <input
            id="tools-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari tool..."
            className="h-11 w-full rounded-lg border border-line bg-surface pr-3 pl-8 text-sm text-ink placeholder:text-ink-3 focus:border-brand-ink sm:h-9 sm:text-xs"
          />
        </div>
      </div>

      {list.length + upcoming.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line py-12 text-center text-sm text-ink-2">
          Tool &quot;{query.trim()}&quot; tidak ditemukan.{" "}
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setCategory("Semua");
            }}
            className="min-h-11 font-semibold text-brand-ink hover:underline"
          >
            Tampilkan semua tools
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {list.map((tool) => (
            <Link key={tool.slug} href={`/tools/${tool.slug}`} className="group flex flex-col justify-between rounded-xl border border-line bg-surface p-5 transition-colors hover:border-brand">
              <div>
                <div className="mb-4 flex items-start justify-between">
                  <div aria-hidden="true" className="flex size-9 items-center justify-center rounded-lg border border-brand-tint bg-brand-soft text-brand-ink">
                    <tool.icon className="size-[18px]" />
                  </div>
                  <span aria-hidden="true" className="text-sm text-brand-ink opacity-0 transition-opacity group-hover:opacity-100">
                    &rarr;
                  </span>
                </div>
                <h2 className="mb-1 text-[15px] font-bold text-ink">{tool.name}</h2>
                <p className="text-xs leading-relaxed text-ink-2">{tool.desc}</p>
              </div>
              <span className="mt-4 font-mono text-[10px] text-ink-3 uppercase">{tool.category}</span>
            </Link>
          ))}
          {upcoming.map((tool) => (
            <div key={tool.id} className="flex flex-col justify-between rounded-xl border border-dashed border-line-strong bg-canvas p-5">
              <div>
                <div className="mb-4 flex items-start justify-between">
                  <div aria-hidden="true" className="flex size-9 items-center justify-center rounded-lg border border-line bg-subtle text-ink-3">
                    <tool.icon className="size-[18px]" />
                  </div>
                  <span className="rounded bg-subtle px-1.5 py-0.5 font-mono text-[10px] text-ink-2">Segera</span>
                </div>
                <h2 className="mb-1 text-[15px] font-bold text-ink-2">{tool.name}</h2>
                <p className="text-xs leading-relaxed text-ink-2">{tool.desc}</p>
              </div>
              <span className="mt-4 font-mono text-[10px] text-ink-3 uppercase">{tool.category}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
