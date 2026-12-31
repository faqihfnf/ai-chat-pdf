"use client";

import { useState } from "react";
import { Loader } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useRenameChat } from "@/hooks/useChats";
import type { PublicChat } from "@/lib/public-chat";

// The server adds ".pdf" back, so people only edit the part they care about.
const MAX_NAME_LENGTH = 251;
const withoutExtension = (fileName: string) => fileName.replace(/\.pdf$/i, "");

type Props = { chat: Pick<PublicChat, "id" | "fileName"> | null; onClose: () => void };

export default function RenameDocumentDialog({ chat, onClose }: Props) {
  const rename = useRenameChat();

  return (
    <Dialog open={chat !== null} onOpenChange={(open) => !open && !rename.isPending && onClose()}>
      <DialogContent className="border-line bg-surface">
        {/* Keyed by document so the field starts from that document's current name. */}
        {chat && <RenameForm key={chat.id} chat={chat} pending={rename.isPending} onSubmit={(fileName) => rename.mutate({ id: chat.id, fileName }, { onSuccess: onClose })} />}
      </DialogContent>
    </Dialog>
  );
}

function RenameForm({ chat, pending, onSubmit }: { chat: Pick<PublicChat, "id" | "fileName">; pending: boolean; onSubmit: (fileName: string) => void }) {
  const current = withoutExtension(chat.fileName);
  const [name, setName] = useState(current);
  const trimmed = name.trim();
  const unchanged = trimmed === current;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (trimmed && !unchanged) onSubmit(trimmed);
      }}
      className="grid gap-4"
    >
      <DialogHeader>
        <DialogTitle className="text-ink">Ganti nama dokumen</DialogTitle>
        <DialogDescription className="text-ink-2">Nama ini hanya untuk tampilan di Pedeef. Isi dokumen dan riwayat chat tidak berubah.</DialogDescription>
      </DialogHeader>

      <div className="space-y-1.5">
        <label htmlFor="rename-document" className="block text-sm font-medium text-ink">
          Nama dokumen
        </label>
        <div className="flex items-center gap-2">
          <Input
            id="rename-document"
            value={name}
            onChange={(event) => setName(event.target.value)}
            onFocus={(event) => event.currentTarget.select()}
            maxLength={MAX_NAME_LENGTH}
            autoComplete="off"
            disabled={pending}
            autoFocus
          />
          <span aria-hidden="true" className="font-mono text-sm text-ink-3">
            .pdf
          </span>
        </div>
      </div>

      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={pending}>
            Batal
          </Button>
        </DialogClose>
        <Button type="submit" disabled={!trimmed || unchanged || pending}>
          {pending && <Loader className="animate-spin" aria-hidden="true" />}
          {pending ? "Menyimpan…" : "Simpan"}
        </Button>
      </DialogFooter>
    </form>
  );
}
