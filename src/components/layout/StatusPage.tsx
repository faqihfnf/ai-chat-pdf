import type { ReactNode } from "react";

type Props = {
  /** Short code shown in a citation-style chip, e.g. "hlm. 404". */
  chip: string;
  title: string;
  children: ReactNode;
  /** Buttons or links that lead the visitor somewhere useful. */
  actions: ReactNode;
};

/** Full-width message for the 404 and error pages, on the same dotted canvas as the hero. */
export default function StatusPage({ chip, title, children, actions }: Props) {
  return (
    <section className="hero-dot-grid flex min-h-[calc(100dvh-3.5rem)] items-center justify-center border-b border-line px-4 py-16">
      <div className="relative z-10 w-full max-w-md text-center">
        {/* Same look as the [hlm. N] chips in chat answers. */}
        <span className="mb-5 inline-flex items-center rounded border border-brand-line bg-brand-soft px-2 py-0.5 font-mono text-sm font-semibold text-brand-ink">
          {chip}
        </span>
        <h1 className="mb-3 text-2xl font-extrabold text-ink sm:text-3xl">{title}</h1>
        <div className="mx-auto mb-7 max-w-sm text-sm leading-relaxed text-ink-2 sm:text-[15px]">{children}</div>
        <div className="flex flex-col justify-center gap-2.5 sm:flex-row">{actions}</div>
      </div>
    </section>
  );
}
