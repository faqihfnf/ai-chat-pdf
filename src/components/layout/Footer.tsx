"use client";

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
        <p className="text-sm text-ink-3">&copy; 2026 Pedeef. Seluruh hak cipta dilindungi.</p>
      </div>
    </footer>
  );
}
