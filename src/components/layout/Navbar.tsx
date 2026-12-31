"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import Logo from "./Logo";
import ModeToggle from "./ModeToggle";
import UserMenu from "./UserMenu";

const LINKS = [
  { href: "/", label: "Beranda", isActive: (path: string) => path === "/" },
  { href: "/tools", label: "Tools", isActive: (path: string) => path.startsWith("/tools") },
  { href: "/chat", label: "Chat", isActive: (path: string) => path.startsWith("/chat") },
];

export default function Navbar() {
  const pathname = usePathname();
  const { data: session } = authClient.useSession();

  return (
    <header className="sticky top-0 z-40 h-14 border-b border-line bg-canvas/95 backdrop-blur-sm">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6">
        <Logo hideWordmarkOnMobile />

        <nav aria-label="Navigasi utama" className="flex h-full items-center gap-1 sm:gap-6">
          {LINKS.map((link) => {
            const active = link.isActive(pathname);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-full items-center px-2 text-[13px] transition-colors sm:px-1.5 sm:text-sm",
                  active ? "font-semibold text-ink" : "font-medium text-ink-2 hover:text-ink"
                )}
              >
                {link.label}
                {active && <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 rounded-t bg-brand" />}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <ModeToggle />
          {session ? (
            <UserMenu name={session.user.name} email={session.user.email} image={session.user.image} />
          ) : (
            <Link
              href={pathname === "/sign-in" ? "/sign-in" : `/sign-in?callbackURL=${encodeURIComponent(pathname)}`}
              className="flex h-11 items-center rounded-lg border border-line bg-surface px-2.5 text-xs font-semibold text-ink transition-colors hover:border-brand-ink sm:h-9"
            >
              Masuk
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
