"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { FileText, Loader, MessageSquare, Trash2 } from "lucide-react";
import PdfViewer, { type ViewerQuote, type ViewerTarget } from "@/components/pdf/PdfViewer";
import { useChatStatus } from "@/hooks/useChatStatus";
import { passagesOnPage, type CitationSource } from "@/lib/citations";
import type { PublicChat } from "@/lib/public-chat";
import { cn } from "@/lib/utils";
import ChatPanel from "./ChatPanel";
import { SidebarToggle } from "./ChatShell";
import DeleteDocumentDialog from "./DeleteDocumentDialog";

// Each fetch signs a new 15-minute URL; refetching on every focus would reload the viewer.
const PREVIEW_URL_STALE_MS = 10 * 60 * 1000;

type Tab = "document" | "chat";

export default function DocumentWorkspace({ chatId }: { chatId: string }) {
  const [tab, setTab] = useState<Tab>("chat");
  const [target, setTarget] = useState<ViewerTarget | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [quote, setQuote] = useState<(ViewerQuote & { nonce: number }) | null>(null);
  const ingestion = useChatStatus(chatId);

  const chat = useQuery({
    queryKey: ["chats", chatId],
    queryFn: async (): Promise<PublicChat & { fileUrl: string | null }> => {
      const res = await fetch(`/api/chat/${chatId}`);
      if (!res.ok) throw new Error("Dokumen tidak ditemukan");
      return res.json();
    },
    staleTime: PREVIEW_URL_STALE_MS,
    refetchOnWindowFocus: false,
  });

  function openCitation(page: number, sources: CitationSource[], document: number) {
    setTarget({ page, passages: passagesOnPage(sources, page, document), nonce: Date.now() });
    // On phones only one pane shows at a time.
    setTab("document");
  }

  // Selected text goes into the question box; on phones that means switching to the chat tab.
  const askAbout = useCallback((selected: ViewerQuote) => {
    setQuote({ ...selected, nonce: Date.now() });
    setTab("chat");
  }, []);

  if (chat.isError) {
    return (
      <div className="flex h-full flex-col">
        <div className="flex items-center border-b border-line bg-surface px-2 py-1.5">
          <SidebarToggle />
        </div>
        <div role="alert" className="m-auto max-w-sm px-4 text-center">
          <p className="mb-1 text-base font-bold text-ink">Dokumen tidak ditemukan</p>
          <p className="mb-4 text-sm text-ink-2">Mungkin sudah dihapus, atau link-nya salah.</p>
          <Link href="/chat" className="inline-flex h-11 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">
            Kembali ke Chat
          </Link>
        </div>
      </div>
    );
  }

  const fileName = chat.data?.fileName ?? "";
  const tabButton = (value: Tab, label: string, Icon: typeof FileText) => (
    <button
      type="button"
      aria-pressed={tab === value}
      onClick={() => setTab(value)}
      className={cn(
        "flex h-11 flex-1 items-center justify-center gap-1.5 border-b-2 text-sm font-semibold transition-colors",
        tab === value ? "border-brand text-ink" : "border-transparent text-ink-2 hover:text-ink"
      )}
    >
      <Icon className="size-4" aria-hidden="true" />
      {label}
    </button>
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div role="group" aria-label="Pilih tampilan" className="flex border-b border-line bg-surface lg:hidden">
        {tabButton("document", "Dokumen", FileText)}
        {tabButton("chat", "Chat", MessageSquare)}
      </div>

      <div className="flex min-h-0 flex-1">
        <section aria-label="Dokumen" className={cn("min-w-0 flex-1 flex-col", tab === "document" ? "flex" : "hidden", "lg:flex")}>
          {chat.isLoading ? (
            <p role="status" className="m-auto flex items-center gap-2 text-sm text-ink-2">
              <Loader className="size-4 animate-spin" aria-hidden="true" /> Memuat dokumen…
            </p>
          ) : chat.data?.fileUrl ? (
            <PdfViewer
              url={chat.data.fileUrl}
              target={target}
              onAsk={ingestion.status === "ready" ? askAbout : undefined}
              toolbarStart={
                <>
                  <SidebarToggle />
                  <span title={fileName} className="truncate text-sm font-semibold text-ink">
                    {fileName}
                  </span>
                </>
              }
              toolbarEnd={
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  aria-label={`Hapus ${fileName}`}
                  className="flex size-11 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-danger-soft hover:text-danger sm:size-9"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              }
            />
          ) : (
            <p className="m-auto px-4 text-center text-sm text-ink-2">Pratinjau dokumen belum tersedia.</p>
          )}
        </section>

        <section aria-label="Chat" className={cn("min-h-0 w-full flex-col border-line bg-surface lg:flex lg:w-[400px] lg:shrink-0 lg:border-l xl:w-[440px]", tab === "chat" ? "flex" : "hidden")}>
          <ChatPanel chatId={chatId} fileName={fileName} status={ingestion.status} pageCount={ingestion.pageCount ?? chat.data?.pageCount ?? null} errorMessage={ingestion.errorMessage} onCite={openCitation} quote={quote} />
        </section>
      </div>

      <DeleteDocumentDialog chat={confirmDelete && chat.data ? chat.data : null} onClose={() => setConfirmDelete(false)} />
    </div>
  );
}
