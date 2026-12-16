"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { authClient } from "@/lib/auth-client";

type Props = {
  name: string;
  email: string;
};

function firstName(name: string, email: string) {
  return name.trim().split(/\s+/)[0] || email.split("@")[0];
}

export default function UserMenu({ name, email }: Props) {
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const shortName = firstName(name, email);

  async function handleSignOut() {
    setIsSigningOut(true);
    await authClient.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Menu akun ${shortName}`}
          className="flex h-11 items-center gap-2 rounded-lg border border-line bg-surface pr-1.5 pl-1.5 transition-colors hover:border-brand-ink sm:h-9 sm:pr-2.5"
        >
          <span aria-hidden="true" className="flex size-6 items-center justify-center rounded bg-brand-soft text-xs font-bold text-brand-ink">
            {shortName[0]?.toUpperCase()}
          </span>
          <span className="hidden max-w-28 truncate text-xs font-semibold text-ink sm:inline">{shortName}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64">
        <div className="mb-3 min-w-0">
          {name && <p className="truncate text-sm font-semibold text-ink">{name}</p>}
          <p className="truncate text-sm text-ink-2">{email}</p>
        </div>
        <Button variant="outline" size="sm" className="w-full" onClick={handleSignOut} disabled={isSigningOut}>
          {isSigningOut ? <Loader className="animate-spin" aria-hidden="true" /> : <LogOut aria-hidden="true" />}
          Keluar
        </Button>
      </PopoverContent>
    </Popover>
  );
}
