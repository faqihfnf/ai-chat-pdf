"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader, LogOut, UserX } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { QuotaMeter, useUsage } from "@/components/chat/QuotaPanel";
import { useChats } from "@/hooks/useChats";
import { authClient } from "@/lib/auth-client";
import { MAX_DOCUMENTS_PER_USER } from "@/lib/upload-limits";
import { cn } from "@/lib/utils";
import DeleteAccountDialog from "./DeleteAccountDialog";

type Props = {
  name: string;
  email: string;
  /** Profile photo from Google. Magic link accounts have none and show the initial. */
  image?: string | null;
};

function firstName(name: string, email: string) {
  return name.trim().split(/\s+/)[0] || email.split("@")[0];
}

function UserAvatar({ image, initial, className }: { image?: string | null; initial: string; className?: string }) {
  return (
    <Avatar className={cn("rounded-md", className)}>
      {/* Google photos can refuse requests that carry a referrer. */}
      {image && <AvatarImage src={image} alt="" referrerPolicy="no-referrer" />}
      <AvatarFallback className="rounded-md bg-brand-soft text-xs font-bold text-brand-ink">{initial}</AvatarFallback>
    </Avatar>
  );
}

const Placeholder = () => <div className="h-7 animate-pulse rounded bg-subtle" />;

export default function UserMenu({ name, email, image }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const shortName = firstName(name, email);
  const initial = shortName[0]?.toUpperCase() ?? "?";

  // Same queries as the chat sidebar, fetched only once the menu has been opened.
  const chats = useChats({ enabled: open });
  const usage = useUsage({ enabled: open });

  async function handleSignOut() {
    setIsSigningOut(true);
    // The client returns failures as `error` and only throws when the request itself fails.
    const result = await authClient.signOut().catch(() => null);
    if (!result || result.error) {
      setIsSigningOut(false);
      toast.error("Gagal keluar. Coba lagi.");
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <>
      {/* Not modal: a modal menu locks the page, and the delete dialog it opens would restore
          that lock on close, leaving every click blocked. */}
      <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`Menu akun ${shortName}`}
            className="flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface pr-1.5 pl-1.5 transition-colors hover:border-brand-ink data-[state=open]:border-brand-ink sm:h-9 sm:pr-2.5"
          >
            <UserAvatar image={image} initial={initial} className="size-6" />
            <span className="hidden max-w-28 truncate text-xs font-semibold text-ink sm:inline">{shortName}</span>
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="w-72">
          <DropdownMenuLabel className="flex items-center gap-3 font-normal">
            <UserAvatar image={image} initial={initial} className="size-9" />
            <div className="min-w-0">
              {name && <p className="truncate text-sm font-semibold text-ink">{name}</p>}
              <p className="truncate text-xs text-ink-2">{email}</p>
            </div>
          </DropdownMenuLabel>

          <DropdownMenuSeparator />

          <DropdownMenuGroup aria-label="Kuota" className="space-y-3 px-2 py-2">
            {chats.isPending ? (
              <Placeholder />
            ) : chats.data ? (
              <QuotaMeter label="Dokumen" used={chats.data.length} max={MAX_DOCUMENTS_PER_USER} />
            ) : (
              <p className="text-[11px] text-ink-3">Kuota dokumen gagal dimuat.</p>
            )}
            {usage.isPending ? (
              <Placeholder />
            ) : usage.data ? (
              <QuotaMeter label="Pertanyaan" hint="(24 jam)" used={usage.data.questionsUsed} max={usage.data.questionsMax} />
            ) : (
              <p className="text-[11px] text-ink-3">Kuota pertanyaan gagal dimuat.</p>
            )}
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          {/* The menu closes on select, then the dialog takes over focus. */}
          <DropdownMenuItem onSelect={() => setDeleteOpen(true)} className="text-ink-2">
            <UserX aria-hidden="true" />
            Hapus akun…
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            disabled={isSigningOut}
            onSelect={(event) => {
              // Keep the menu open so the spinner shows until the session is gone.
              event.preventDefault();
              void handleSignOut();
            }}
          >
            {isSigningOut ? <Loader className="animate-spin" aria-hidden="true" /> : <LogOut aria-hidden="true" />}
            {isSigningOut ? "Keluar…" : "Keluar"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <DeleteAccountDialog open={deleteOpen} onOpenChange={setDeleteOpen} documentCount={chats.data?.length} />
    </>
  );
}
