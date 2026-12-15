"use client";

import Link from "next/link";
import ModeToggle from "./ModeToggle";
import UserMenu from "./UserMenu";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export default function Navbar() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const { data: session, isPending } = authClient.useSession();

  const isHome = pathname === "/";
  const isSignInPage = pathname === "/sign-in";
  const isSignedIn = Boolean(session);

  const linkClass = (path: string) => `font-semibold text-lg dark:text-orang-500 ${pathname === path ? "text-orange-500 dark:text-amber-500" : "text-slate-800 dark:text-orange-500 hover:text-orange-500 dark:hover:text-amber-500"}`;

  return (
    <div className="fixed items-center justify-between flex w-full p-3 top-0 z-50 bg-white/10 backdrop-blur-md border-b-[1px] border-slate-300/20 h-14">
      {/* Logo */}
      <Link href="/" className="flex">
        <Image src="/logo.png" width={40} height={40} alt="Pedeef logo" className="" />{" "}
        <span className="text-3xl bg-clip-text text-transparent bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 font-righteous font-extrabold mt-1 -ml-1.5">Pedeef.</span>
      </Link>

      {/* Desktop Menu */}
      {isSignedIn && !isHome && (
        <div className="hidden md:flex items-center gap-4 dark:text-orange-500">
          <Link href="/dashboard" className={linkClass("/dashboard")}>
            Chat
          </Link>
          <Link href="/tools" className={linkClass("/tools")}>
            Tools
          </Link>
        </div>
      )}

      {/* Right Section */}
      <div className="flex items-center gap-4">
        {!isHome && <ModeToggle />}

        {session && <UserMenu name={session.user.name} email={session.user.email} image={session.user.image} />}

        {!isPending && !isSignedIn && !isHome && !isSignInPage && (
          <Button asChild variant="primary" size="sm">
            <Link href={`/sign-in?callbackURL=${encodeURIComponent(pathname)}`}>Sign in</Link>
          </Button>
        )}

        {/* Mobile Menu Toggle */}
        {isSignedIn && !isHome && (
          <button className="md:hidden p-2" onClick={() => setIsOpen(!isOpen)} aria-label={isOpen ? "Close menu" : "Open menu"} aria-expanded={isOpen}>
            {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        )}
      </div>

      {/* Mobile Dropdown */}
      {isOpen && (
        <div className="absolute top-14 right-0 bg-white dark:bg-slate-900 w-full shadow-lg py-2 md:hidden">
          <Link href="/dashboard" className={`block px-4 py-2 ${pathname === "/dashboard" ? "text-orange-500" : "hover:bg-slate-100 dark:hover:bg-slate-800"}`} onClick={() => setIsOpen(false)}>
            Chat
          </Link>
          <Link href="/tools" className={`block px-4 py-2 ${pathname === "/tools" ? "text-orange-500" : "hover:bg-slate-100 dark:hover:bg-slate-800"}`} onClick={() => setIsOpen(false)}>
            Tools
          </Link>
        </div>
      )}
    </div>
  );
}
