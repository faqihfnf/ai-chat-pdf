"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader, LogOut } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { authClient } from "@/lib/auth-client";

type Props = {
  name: string;
  email: string;
  image?: string | null;
};

function getInitials(name: string, email: string) {
  const source = name.trim() || email;
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  return (parts[0]?.[0] ?? "?").concat(parts[1]?.[0] ?? "").toUpperCase();
}

export default function UserMenu({ name, email, image }: Props) {
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function handleSignOut() {
    setIsSigningOut(true);
    await authClient.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="rounded-full cursor-pointer outline-none focus-visible:ring-[3px] focus-visible:ring-orange-400/60" aria-label="Open account menu">
          <Avatar className="size-8">
            {image && <AvatarImage src={image} alt="" />}
            <AvatarFallback className="bg-orange-100 text-xs font-semibold text-orange-700">{getInitials(name, email)}</AvatarFallback>
          </Avatar>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64">
        <div className="mb-3 min-w-0">
          {name && <p className="truncate text-sm font-semibold">{name}</p>}
          <p className="truncate text-sm text-muted-foreground">{email}</p>
        </div>
        <Button variant="outline" size="sm" className="w-full" onClick={handleSignOut} disabled={isSigningOut}>
          {isSigningOut ? <Loader className="animate-spin" /> : <LogOut />}
          Sign out
        </Button>
      </PopoverContent>
    </Popover>
  );
}
