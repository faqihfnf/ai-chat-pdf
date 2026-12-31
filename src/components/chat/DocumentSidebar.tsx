"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertCircle, FileText, Loader, Pencil, Plus, Trash2 } from "lucide-react";
import { useDropzone } from "react-dropzone";
import { toast } from "sonner";
import { useChats } from "@/hooks/useChats";
import { dropRejectionMessage, useUploadPdf } from "@/hooks/useUploadPdf";
import type { PublicChat } from "@/lib/public-chat";
import { MAX_DOCUMENTS_PER_USER, MAX_PDF_SIZE_BYTES } from "@/lib/upload-limits";
import { cn } from "@/lib/utils";
import DeleteDocumentDialog from "./DeleteDocumentDialog";
import QuotaPanel from "./QuotaPanel";
import RenameDocumentDialog from "./RenameDocumentDialog";

function StatusIcon({ status }: { status: PublicChat["status"] }) {
  if (status === "failed") {
    return (
      <>
        <AlertCircle className="size-3.5 shrink-0 text-danger" aria-hidden="true" />
        <span className="sr-only">(gagal dibaca)</span>
      </>
    );
  }
  if (status !== "ready") {
    return (
      <>
        <Loader className="size-3.5 shrink-0 animate-spin text-brand-ink" aria-hidden="true" />
        <span className="sr-only">(sedang dibaca)</span>
      </>
    );
  }
  return null;
}

export default function DocumentSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { id: openId } = useParams<{ id?: string }>();
  const chats = useChats();
  const { upload, isPending, stage } = useUploadPdf();
  const [toDelete, setToDelete] = useState<PublicChat | null>(null);
  const [toRename, setToRename] = useState<PublicChat | null>(null);

  const used = chats.data?.length ?? 0;
  const atLimit = used >= MAX_DOCUMENTS_PER_USER;

  const { getInputProps, open } = useDropzone({
    accept: { "application/pdf": [".pdf"] },
    maxFiles: 1,
    maxSize: MAX_PDF_SIZE_BYTES,
    noClick: true,
    noKeyboard: true,
    noDrag: true,
    disabled: atLimit || isPending,
    onDropAccepted: ([file]) => {
      onNavigate?.();
      upload(file);
    },
    onDropRejected: (rejections) => toast.error(dropRejectionMessage(rejections)),
  });

  return (
    <div className="flex h-full w-full flex-col">
      <div className="p-3">
        <input {...getInputProps()} aria-label="Pilih file PDF" />
        <button
          type="button"
          onClick={open}
          disabled={atLimit || isPending}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50"
        >
          {isPending ? <Loader className="size-4 animate-spin" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
          {isPending ? (stage === "processing" ? "Menyiapkan…" : "Mengunggah…") : "Unggah PDF"}
        </button>
        {atLimit && <p className="mt-2 text-[11px] leading-relaxed text-ink-2">Kuota {MAX_DOCUMENTS_PER_USER} dokumen sudah penuh. Hapus satu dokumen untuk mengunggah yang baru.</p>}
      </div>

      <nav aria-label="Daftar dokumen" className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        <p className="mb-2 px-1 font-mono text-[11px] tracking-wider text-ink-3 uppercase">Daftar Dokumen</p>

        {chats.isLoading ? (
          <div role="status" aria-label="Memuat daftar dokumen" className="space-y-2">
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="h-11 animate-pulse rounded-lg bg-subtle" />
            ))}
          </div>
        ) : chats.isError ? (
          <div role="alert" className="rounded-lg border border-danger-line bg-danger-soft p-3 text-xs text-danger">
            Daftar dokumen gagal dimuat.{" "}
            <button type="button" onClick={() => chats.refetch()} className="min-h-6 font-semibold underline underline-offset-2">
              Coba lagi
            </button>
          </div>
        ) : used === 0 ? (
          <p className="rounded-lg border border-dashed border-line-strong p-3 text-xs leading-relaxed text-ink-2">Belum ada dokumen. Unggah PDF untuk mulai bertanya.</p>
        ) : (
          <ul className="space-y-1">
            {chats.data!.map((chat) => {
              const active = chat.id === openId;
              return (
                <li key={chat.id} className="flex items-center gap-1">
                  <Link
                    href={`/chat/${chat.id}`}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    title={chat.fileName}
                    className={cn(
                      "flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-sm transition-colors",
                      active ? "bg-brand-soft font-semibold text-brand-ink" : "text-ink-2 hover:bg-subtle hover:text-ink"
                    )}
                  >
                    <FileText className="size-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{chat.fileName}</span>
                    <StatusIcon status={chat.status} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setToRename(chat)}
                    aria-label={`Ganti nama ${chat.fileName}`}
                    className="flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-subtle hover:text-ink sm:size-9"
                  >
                    <Pencil className="size-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setToDelete(chat)}
                    aria-label={`Hapus ${chat.fileName}`}
                    className="flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-danger-soft hover:text-danger sm:size-9"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </nav>

      <div className="border-t border-line p-3">
        <QuotaPanel used={used} loading={chats.isLoading} />
      </div>

      <DeleteDocumentDialog chat={toDelete} onClose={() => setToDelete(null)} />
      <RenameDocumentDialog chat={toRename} onClose={() => setToRename(null)} />
    </div>
  );
}
