"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wordmark } from "./Logo";

export default function Footer() {
  const pathname = usePathname();
  // The chat workspace fills the screen, so it has no footer.
  if (pathname.startsWith("/chat")) return null;

  return (
    <footer className="border-t border-line px-4 py-7 sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
        <p className="text-sm text-ink-2">
          <Wordmark className="text-sm" />
          <span aria-hidden="true" className="mx-2">
            &bull;
          </span>
          Chat PDF dan tools PDF oleh <span className="font-medium text-ink">Faqih Nur Fahmi</span>
        </p>
        <div className="flex flex-col items-center gap-2 sm:items-end">
          <nav aria-label="Dokumen legal" className="flex gap-1 text-sm">
            <Link href="/privasi" className="inline-flex min-h-11 items-center px-2 text-ink-2 underline-offset-2 hover:text-brand-ink hover:underline sm:min-h-0">
              Kebijakan Privasi
            </Link>
            <Link href="/ketentuan" className="inline-flex min-h-11 items-center px-2 text-ink-2 underline-offset-2 hover:text-brand-ink hover:underline sm:min-h-0">
              Ketentuan Layanan
            </Link>
          </nav>
          <p className="text-sm text-ink-3">&copy; 2026 Pedeef. Seluruh hak cipta dilindungi.</p>
        </div>
      </div>
    </footer>
  );
}
