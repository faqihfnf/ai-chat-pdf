import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { TOOLS } from "@/lib/tools";

export default function PopularTools() {
  const popular = TOOLS.slice(0, 4);

  return (
    <section aria-labelledby="tools-title" className="mx-auto max-w-6xl border-b border-line px-4 py-16 sm:px-6">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h2 id="tools-title" className="text-xl font-bold text-ink sm:text-2xl">
            Semua alat PDF di satu tempat
          </h2>
          <p className="mt-0.5 text-sm text-ink-2">Sebagian besar diproses langsung di browser, tanpa aplikasi tambahan.</p>
        </div>
        <Link href="/tools" className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-semibold text-brand-ink hover:underline">
          Lihat semua {TOOLS.length} alat
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {popular.map((tool) => (
          <Link key={tool.slug} href={`/tools/${tool.slug}`} className="group flex min-h-36 flex-col justify-between rounded-xl border border-line bg-surface p-5 transition-colors hover:border-brand">
            <div aria-hidden="true" className="mb-3.5 flex size-9 items-center justify-center rounded-lg border border-brand-line bg-brand-soft text-brand-ink">
              <tool.icon className="size-[18px]" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-ink transition-colors group-hover:text-brand-ink">{tool.name}</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-2">{tool.desc}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
