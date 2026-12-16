import Link from "next/link";
import { CONTACT_EMAIL, LEGAL_EFFECTIVE_DATE } from "@/lib/site";

export function ContactEmail() {
  if (!CONTACT_EMAIL) return <span className="font-mono text-ink">[EMAIL KONTAK]</span>;
  return (
    <a href={`mailto:${CONTACT_EMAIL}`} className="font-medium text-brand-ink underline underline-offset-2">
      {CONTACT_EMAIL}
    </a>
  );
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-9">
      <h2 className="mb-3 text-lg font-bold text-ink">{title}</h2>
      <div className="space-y-3 text-sm leading-relaxed text-ink-2 [&_li]:pl-1 [&_strong]:font-semibold [&_strong]:text-ink [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">{children}</div>
    </section>
  );
}

export default function LegalPage({ title, intro, other, children }: { title: string; intro: string; other: { href: string; label: string }; children: React.ReactNode }) {
  return (
    <article className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16">
      <p className="mb-2 font-mono text-[11px] tracking-wider text-ink-3 uppercase">Berlaku sejak {LEGAL_EFFECTIVE_DATE}</p>
      <h1 className="mb-4 text-3xl font-extrabold text-ink">{title}</h1>
      <p className="text-base leading-relaxed text-ink-2">{intro}</p>
      {children}
      <p className="mt-12 border-t border-line pt-6 text-sm text-ink-2">
        Baca juga:{" "}
        <Link href={other.href} className="font-medium text-brand-ink underline underline-offset-2">
          {other.label}
        </Link>
      </p>
    </article>
  );
}
