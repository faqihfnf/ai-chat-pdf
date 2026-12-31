"use client";

import { useState } from "react";
import { Download, FileText, Hash, Loader } from "lucide-react";
import { toast } from "sonner";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useChats } from "@/hooks/useChats";
import { downloadBlob } from "@/hooks/useToolRun";
import { conversationToMarkdown, type DocumentNames } from "@/lib/chat-export";
import type { ChatMessage } from "./MessageList";

type Props = { fileName: string; messages: ChatMessage[]; disabled: boolean; className: string };

/** The chat header's download button: the conversation as a PDF with source quotes, or as Markdown. */
export default function ExportMenu({ fileName, messages, disabled, className }: Props) {
  // Every document the user has, so "dok. 2" in an older answer still gets its name after it was unlinked.
  const chats = useChats();
  const [making, setMaking] = useState(false);
  const title = fileName || "dokumen";
  const base = (fileName || "Pedeef").replace(/\.pdf$/i, "");
  const documentNames = (): DocumentNames => Object.fromEntries((chats.data ?? []).map((chat) => [chat.id, chat.fileName]));

  function downloadMarkdown() {
    const markdown = conversationToMarkdown(title, messages, { documentNames: documentNames() });
    downloadBlob(new Blob([markdown], { type: "text/markdown;charset=utf-8" }), `${base}_percakapan.md`);
  }

  async function downloadPdf() {
    setMaking(true);
    try {
      // pdf-lib, fontkit and the Markdown parser load only now, not with the chat.
      const { conversationToPdf, loadPdfAssets } = await import("@/lib/chat-export-pdf");
      const bytes = await conversationToPdf(title, messages, { assets: await loadPdfAssets(), documentNames: documentNames() });
      downloadBlob(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" }), `${base}_percakapan.pdf`);
    } catch (error) {
      console.error("Conversation PDF failed", error);
      toast.error("PDF percakapan gagal dibuat. Coba lagi, atau unduh sebagai Markdown.");
    } finally {
      setMaking(false);
    }
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        disabled={disabled || making}
        className={className}
        aria-label={making ? "Membuat PDF percakapan…" : "Unduh percakapan"}
        aria-busy={making}
        title={making ? "Membuat PDF…" : "Unduh percakapan"}
      >
        {making ? <Loader className="size-3.5 animate-spin" aria-hidden="true" /> : <Download className="size-3.5" aria-hidden="true" />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 border-line bg-surface">
        <DropdownMenuLabel className="text-xs font-semibold text-ink-3">Unduh percakapan</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={downloadPdf} className="items-start">
          <FileText className="mt-0.5 text-brand-ink" aria-hidden="true" />
          <span>
            <span className="block font-medium text-ink">PDF dengan kutipan sumber</span>
            <span className="block text-xs text-ink-2">Kalimat yang dirujuk ikut tercetak</span>
          </span>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={downloadMarkdown} className="items-start">
          <Hash className="mt-0.5 text-ink-2" aria-hidden="true" />
          <span>
            <span className="block font-medium text-ink">Markdown (.md)</span>
            <span className="block text-xs text-ink-2">Teks untuk aplikasi catatan</span>
          </span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
