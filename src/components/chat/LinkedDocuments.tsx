"use client";

import { FileText, Files, Loader, Plus, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { MAX_DOCUMENTS_PER_CHAT } from "@/constant/chat-limits";
import { useChats } from "@/hooks/useChats";
import { useLinkedDocuments } from "@/hooks/useLinkedDocuments";

const rowButton = "flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-subtle hover:text-ink disabled:opacity-40 sm:size-8";

// Picks which of the user's other documents this chat also searches. The chat's own document
// is always first and cannot be removed.
export default function LinkedDocuments({ chatId, fileName, disabled }: { chatId: string; fileName: string; disabled: boolean }) {
  const { linked, add, remove } = useLinkedDocuments(chatId);
  const chats = useChats();
  const documents = linked.data ?? [];
  const linkedIds = new Set(documents.map((document) => document.id));
  const candidates = (chats.data ?? []).filter((chat) => chat.id !== chatId && chat.status === "ready" && !linkedIds.has(chat.id));
  const full = documents.length + 1 >= MAX_DOCUMENTS_PER_CHAT;
  const busy = add.isPending || remove.isPending;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-ink-2 transition-colors hover:bg-subtle hover:text-ink disabled:opacity-40 sm:h-8"
        >
          <Files className="size-3.5" aria-hidden="true" />
          Dokumen ({documents.length + 1})
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 border-line bg-surface p-0 text-ink">
        <div className="border-b border-line px-4 py-3">
          <p className="text-sm font-bold">Dokumen yang ditanya</p>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-2">Jawaban mencari di semua dokumen ini, dan rujukannya menyebut nomor dokumen, misalnya &ldquo;dok. 2 hlm. 4&rdquo;.</p>
        </div>

        <ol className="max-h-56 space-y-1 overflow-y-auto px-2 py-2">
          <li className="flex items-center gap-2 rounded-lg px-2 py-1.5">
            <span className="w-5 shrink-0 font-mono text-[11px] text-ink-3">1</span>
            <span title={fileName} className="min-w-0 flex-1 truncate text-xs font-medium">
              {fileName}
            </span>
            <span className="shrink-0 text-[11px] text-ink-3">utama</span>
          </li>
          {documents.map((document, index) => (
            <li key={document.id} className="flex items-center gap-2 rounded-lg px-2 py-0.5">
              <span className="w-5 shrink-0 font-mono text-[11px] text-ink-3">{index + 2}</span>
              <span title={document.fileName} className="min-w-0 flex-1 truncate text-xs">
                {document.fileName}
              </span>
              <button type="button" onClick={() => remove.mutate(document.id)} disabled={busy} aria-label={`Lepas ${document.fileName} dari chat ini`} className={rowButton}>
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ol>
        {linked.isError && (
          <p role="alert" className="px-4 pb-2 text-xs text-danger">
            {linked.error.message}
          </p>
        )}

        <div className="border-t border-line px-2 py-2">
          <p className="px-2 pb-1 text-xs font-semibold text-ink-2">Tambah dokumen</p>
          {full ? (
            <p className="px-2 pb-1 text-xs text-ink-2">Sudah {MAX_DOCUMENTS_PER_CHAT} dokumen, batas untuk satu chat. Lepas satu dokumen untuk menambah yang lain.</p>
          ) : chats.isLoading ? (
            <p role="status" className="flex items-center gap-2 px-2 pb-1 text-xs text-ink-2">
              <Loader className="size-3.5 animate-spin" aria-hidden="true" /> Memuat dokumenmu…
            </p>
          ) : candidates.length === 0 ? (
            <p className="px-2 pb-1 text-xs leading-relaxed text-ink-2">Belum ada dokumen lain yang siap ditanya. Unggah PDF lain dari halaman Chat, lalu tambahkan di sini.</p>
          ) : (
            <ul className="max-h-48 space-y-0.5 overflow-y-auto">
              {candidates.map((chat) => (
                <li key={chat.id}>
                  <button
                    type="button"
                    onClick={() => add.mutate(chat.id)}
                    disabled={busy}
                    className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-xs text-ink transition-colors hover:bg-subtle disabled:opacity-40 sm:min-h-9"
                  >
                    <FileText className="size-3.5 shrink-0 text-ink-3" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{chat.fileName}</span>
                    <Plus className="size-3.5 shrink-0 text-brand-ink" aria-hidden="true" />
                    <span className="sr-only">Tambahkan ke chat ini</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
