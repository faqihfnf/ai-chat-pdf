"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { FileText, Loader, MessageSquare, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import PdfViewer, { type ViewerQuote, type ViewerTarget } from "@/components/pdf/PdfViewer";
import { useChatStatus } from "@/hooks/useChatStatus";
import { useLinkedDocuments } from "@/hooks/useLinkedDocuments";
import { documentIdOf, passagesOnPage, type CitationSource } from "@/lib/citations";
import type { PageWord } from "@/lib/page-words";
import type { PublicChat } from "@/lib/public-chat";
import { cn } from "@/lib/utils";
import ChatPanel from "./ChatPanel";
import { SidebarToggle } from "./ChatShell";
import DeleteDocumentDialog from "./DeleteDocumentDialog";
import RenameDocumentDialog from "./RenameDocumentDialog";

// Each fetch signs a new 15-minute URL; refetching on every focus would reload the viewer.
const PREVIEW_URL_STALE_MS = 10 * 60 * 1000;

type Tab = "document" | "chat";
type Preview = PublicChat & { fileUrl: string | null };

// A document with a fresh signed URL for the viewer. Also used for linked documents.
function useDocumentPreview(id: string, enabled = true) {
  return useQuery({
    queryKey: ["chats", id],
    queryFn: async (): Promise<Preview> => {
      const res = await fetch(`/api/chat/${id}`);
      if (!res.ok) throw new Error("Dokumen tidak ditemukan");
      return res.json();
    },
    enabled,
    staleTime: PREVIEW_URL_STALE_MS,
    refetchOnWindowFocus: false,
  });
}

export default function DocumentWorkspace({ chatId }: { chatId: string }) {
  const [tab, setTab] = useState<Tab>("chat");
  const [target, setTarget] = useState<ViewerTarget | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [quote, setQuote] = useState<(ViewerQuote & { fileName?: string; nonce: number }) | null>(null);
  // The document in the viewer: the chat's own, or a linked one opened from a citation.
  const [viewingId, setViewingId] = useState(chatId);
  const ingestion = useChatStatus(chatId);
  const { linked } = useLinkedDocuments(chatId);

  const chat = useDocumentPreview(chatId);
  const other = useDocumentPreview(viewingId, viewingId !== chatId);
  const viewing = viewingId === chatId ? chat : other;
  const viewingMain = viewingId === chatId;

  function openCitation(page: number, sources: CitationSource[], document: number, claim?: string) {
    const documentId = document === 1 ? chatId : documentIdOf(sources, document);
    if (!documentId) {
      toast.error(`Dokumen ${document} tidak ada di sumber jawaban ini.`);
      return;
    }
    setViewingId(documentId);
    setTarget({ page, passages: passagesOnPage(sources, page, document), claim, nonce: Date.now() });
    // On phones only one pane shows at a time.
    setTab("document");
  }

  // Selected text goes into the question box; on phones that means switching to the chat tab.
  const viewingName = viewing.data?.fileName;
  const askAbout = useCallback(
    (selected: ViewerQuote) => {
      setQuote({ ...selected, fileName: viewingMain ? undefined : viewingName, nonce: Date.now() });
      setTab("chat");
    },
    [viewingMain, viewingName]
  );

  // OCR word positions of a page of the document in the viewer, for highlighting on scans.
  const loadWords = useCallback(async (page: number): Promise<PageWord[]> => {
    const res = await fetch(`/api/chat/${viewingId}/pages/${page}/words`);
    if (!res.ok) return [];
    const body = (await res.json()) as { words?: PageWord[] };
    return body.words ?? [];
  }, [viewingId]);

  function showDocument(id: string) {
    setViewingId(id);
    setTarget(null);
  }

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
  // Main document first, then linked ones, plus a document opened from an older answer that is no longer linked.
  const choices = [{ id: chatId, fileName }, ...(linked.data ?? []).map((document) => ({ id: document.id, fileName: document.fileName }))];
  if (!choices.some((choice) => choice.id === viewingId) && viewingName) choices.push({ id: viewingId, fileName: viewingName });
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
          {viewing.isLoading ? (
            <p role="status" className="m-auto flex items-center gap-2 text-sm text-ink-2">
              <Loader className="size-4 animate-spin" aria-hidden="true" /> Memuat dokumen…
            </p>
          ) : viewing.isError ? (
            <div role="alert" className="m-auto max-w-sm px-4 text-center">
              <p className="mb-3 text-sm text-ink-2">Dokumen ini tidak ditemukan. Mungkin sudah dihapus.</p>
              <button type="button" onClick={() => showDocument(chatId)} className="inline-flex h-11 items-center rounded-xl border border-line px-4 text-sm font-semibold text-ink hover:border-brand-ink">
                Kembali ke dokumen utama
              </button>
            </div>
          ) : viewing.data?.fileUrl ? (
            <PdfViewer
              // A new document starts with a fresh viewer: page, zoom, and search.
              key={viewingId}
              url={viewing.data.fileUrl}
              target={target}
              loadWords={loadWords}
              onAsk={ingestion.status === "ready" ? askAbout : undefined}
              toolbarStart={
                <>
                  <SidebarToggle />
                  {choices.length > 1 ? (
                    <>
                      <label htmlFor="viewer-document" className="sr-only">
                        Dokumen yang ditampilkan
                      </label>
                      <select
                        id="viewer-document"
                        value={viewingId}
                        onChange={(event) => showDocument(event.target.value)}
                        className="h-11 max-w-[14rem] min-w-0 truncate rounded-md border border-line bg-canvas px-2 text-sm font-semibold text-ink sm:h-8"
                      >
                        {choices.map((choice, index) => (
                          <option key={choice.id} value={choice.id}>
                            {index + 1}. {choice.fileName}
                          </option>
                        ))}
                      </select>
                    </>
                  ) : (
                    <span title={fileName} className="truncate text-sm font-semibold text-ink">
                      {fileName}
                    </span>
                  )}
                </>
              }
              toolbarEnd={
                // Linked documents are renamed and deleted from their own chat, not from here.
                viewingMain && (
                  <>
                    <button
                      type="button"
                      onClick={() => setRenaming(true)}
                      aria-label={`Ganti nama ${fileName}`}
                      className="flex size-11 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-subtle hover:text-ink sm:size-9"
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      aria-label={`Hapus ${fileName}`}
                      className="flex size-11 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-danger-soft hover:text-danger sm:size-9"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </>
                )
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
      <RenameDocumentDialog chat={renaming && chat.data ? chat.data : null} onClose={() => setRenaming(false)} />
    </div>
  );
}
