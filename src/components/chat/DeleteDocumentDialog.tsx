"use client";

import { Loader } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";
import { useDeleteChat } from "@/hooks/useChats";
import type { PublicChat } from "@/lib/public-chat";

type Props = { chat: Pick<PublicChat, "id" | "fileName"> | null; onClose: () => void };

export default function DeleteDocumentDialog({ chat, onClose }: Props) {
  const remove = useDeleteChat();

  return (
    <AlertDialog open={chat !== null} onOpenChange={(open) => !open && !remove.isPending && onClose()}>
      <AlertDialogContent className="border-line bg-surface">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-ink">Hapus dokumen ini?</AlertDialogTitle>
          <AlertDialogDescription className="text-ink-2">
            <span className="font-semibold break-all text-ink">{chat?.fileName}</span> beserta seluruh riwayat chat-nya akan dihapus permanen dari server Pedeef. Tindakan ini tidak bisa dibatalkan.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={remove.isPending}>Batal</AlertDialogCancel>
          <AlertDialogAction
            disabled={remove.isPending}
            className={buttonVariants({ variant: "destructive" })}
            onClick={(event) => {
              // Keep the dialog open until the request finishes.
              event.preventDefault();
              if (chat) remove.mutate(chat.id, { onSettled: onClose });
            }}
          >
            {remove.isPending && <Loader className="animate-spin" aria-hidden="true" />}
            {remove.isPending ? "Menghapus…" : "Hapus Dokumen"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
