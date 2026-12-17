"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useChat } from "@ai-sdk/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DefaultChatTransport, type UIMessage } from "ai";
import { AlertCircle, Download, Loader, RotateCcw, Send, Square } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";
import { useLinkedDocuments } from "@/hooks/useLinkedDocuments";
import { downloadBlob } from "@/hooks/useToolRun";
import { conversationToMarkdown } from "@/lib/chat-export";
import type { CitationSource, MessageMetadata } from "@/lib/citations";
import type { PublicChat } from "@/lib/public-chat";
import LinkedDocuments from "./LinkedDocuments";
import MessageList, { type ChatMessage } from "./MessageList";

type PedeefMessage = UIMessage<MessageMetadata>;

type Props = {
  chatId: string;
  fileName: string;
  status: PublicChat["status"] | undefined;
  pageCount: number | null;
  errorMessage: string | null;
  onCite: (page: number, sources: CitationSource[], document: number, claim?: string) => void;
  /** Text selected in the viewer to ask about; a new nonce puts it in the question box. */
  quote?: { text: string; page: number; fileName?: string; nonce: number } | null;
};

const MAX_MESSAGE_CHARS = 4000;
// Starters for any document, used until (or instead of, if that fails) the questions written
// from this document's content arrive. They only show before the first question.
const GENERIC_QUESTIONS = ["Ringkas poin utama dokumen ini", "Apa kesimpulannya?", "Istilah penting apa saja yang dijelaskan?", "Buat 5 pertanyaan latihan dari isi dokumen ini"];
const MAX_TEXTAREA_HEIGHT = 160;
// Long selections are cut so the question still fits in MAX_MESSAGE_CHARS.
const MAX_QUOTE_CHARS = 1200;

// fileName is set when the quote comes from a linked document rather than the chat's own.
function quoteBlock({ text, page, fileName }: { text: string; page: number; fileName?: string }) {
  const cut = text.length > MAX_QUOTE_CHARS ? `${text.slice(0, MAX_QUOTE_CHARS).trimEnd()}…` : text;
  return `Tentang bagian ini (${fileName ? `${fileName}, ` : ""}hlm. ${page}):\n"${cut}"\n\n`;
}

function toUIMessage(message: ChatMessage): PedeefMessage {
  return { id: message.id, role: message.role, parts: [{ type: "text", text: message.content }], metadata: { sources: message.sources ?? undefined } };
}

function toChatMessage(message: PedeefMessage): ChatMessage {
  const content = message.parts.map((part) => (part.type === "text" ? part.text : "")).join("");
  return { id: message.id, role: message.role === "user" ? "user" : "assistant", content, sources: message.metadata?.sources };
}

// The transport throws the raw response body; surface the API's { message } when there is one.
function readableError(error: Error) {
  try {
    const parsed = JSON.parse(error.message);
    if (typeof parsed?.message === "string") return parsed.message;
  } catch {}
  return "Jawaban gagal dibuat. Coba lagi.";
}

export default function ChatPanel(props: Props) {
  const history = useQuery({
    queryKey: ["messages", props.chatId],
    queryFn: async (): Promise<ChatMessage[]> => {
      const res = await fetch(`/api/chat/${props.chatId}/messages`);
      if (!res.ok) throw new Error("Riwayat chat gagal dimuat");
      return res.json();
    },
    // useChat reads these once and owns the conversation after that, so never refetch while
    // mounted, and drop the cache on unmount so returning to the chat loads the latest turns.
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

  const linkedCount = useLinkedDocuments(props.chatId).linked.data?.length ?? 0;
  const ready = props.pageCount ? `${props.pageCount} halaman terindeks` : "Siap ditanya";
  const subtitle = props.status === "ready" ? (linkedCount ? `${linkedCount + 1} dokumen ditanya bersama` : ready) : props.status === "failed" ? "Dokumen gagal dibaca" : "Sedang membaca dokumen…";

  return (
    <div className="flex h-full min-h-0 flex-col">
      {history.data && !history.isError ? (
        // Keyed by chat so switching documents starts a fresh conversation state.
        <Conversation key={props.chatId} {...props} subtitle={subtitle} multiple={linkedCount > 0} initialMessages={history.data.map(toUIMessage)} />
      ) : (
        <>
          <PanelHeader subtitle={subtitle} />
          {history.isError ? (
            <div role="alert" className="m-4 rounded-lg border border-danger-line bg-danger-soft p-3 text-sm text-danger">
              Riwayat chat gagal dimuat.{" "}
              <button type="button" onClick={() => history.refetch()} className="min-h-6 font-semibold underline underline-offset-2">
                Coba lagi
              </button>
            </div>
          ) : (
            <p role="status" className="flex flex-1 items-center justify-center gap-2 text-sm text-ink-2">
              <Loader className="size-4 animate-spin" aria-hidden="true" /> Memuat riwayat chat…
            </p>
          )}
        </>
      )}
    </div>
  );
}

function PanelHeader({ subtitle, action }: { subtitle: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2">
      <div className="min-w-0">
        <h2 className="text-sm font-bold text-ink">Chat dengan AI</h2>
        <p className="truncate font-mono text-[11px] text-ink-3">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

// Icon-only: the header also holds the document picker, and the panel is 400 px wide.
const headerAction = "inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-2 transition-colors hover:bg-subtle hover:text-ink disabled:opacity-40 sm:size-8";

function DownloadButton({ fileName, messages, disabled }: { fileName: string; messages: ChatMessage[]; disabled: boolean }) {
  function download() {
    const markdown = conversationToMarkdown(fileName || "dokumen", messages);
    const base = (fileName || "Pedeef").replace(/\.pdf$/i, "");
    downloadBlob(new Blob([markdown], { type: "text/markdown;charset=utf-8" }), `${base}_percakapan.md`);
  }

  return (
    <button type="button" onClick={download} disabled={disabled} className={headerAction} aria-label="Unduh percakapan sebagai Markdown" title="Unduh percakapan (.md)">
      <Download className="size-3.5" aria-hidden="true" />
    </button>
  );
}

function ClearHistoryButton({ chatId, disabled, onCleared }: { chatId: string; disabled: boolean; onCleared: () => void }) {
  const [open, setOpen] = useState(false);
  const clear = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/chat/${chatId}/messages`, { method: "DELETE" });
      if (!res.ok) throw new Error("Riwayat chat gagal dihapus");
    },
    onSuccess: () => {
      onCleared();
      toast.success("Riwayat chat dihapus.");
    },
    onError: () => toast.error("Riwayat chat gagal dihapus. Coba lagi."),
    onSettled: () => setOpen(false),
  });

  return (
    <AlertDialog open={open} onOpenChange={(next) => !clear.isPending && setOpen(next)}>
      <AlertDialogTrigger asChild>
        <button type="button" disabled={disabled} className={headerAction} aria-label="Hapus riwayat chat" title="Hapus riwayat chat">
          <RotateCcw className="size-3.5" aria-hidden="true" />
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent className="border-line bg-surface">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-ink">Hapus riwayat chat?</AlertDialogTitle>
          <AlertDialogDescription className="text-ink-2">
            Semua pertanyaan dan jawaban untuk dokumen ini dihapus permanen. Dokumennya tetap tersimpan. Pertanyaan yang sudah dikirim tetap dihitung dalam kuota 24 jam.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={clear.isPending}>Batal</AlertDialogCancel>
          <AlertDialogAction
            disabled={clear.isPending}
            className={buttonVariants({ variant: "destructive" })}
            onClick={(event) => {
              event.preventDefault();
              clear.mutate();
            }}
          >
            {clear.isPending && <Loader className="animate-spin" aria-hidden="true" />}
            {clear.isPending ? "Menghapus…" : "Hapus Riwayat"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function Conversation({ chatId, fileName, status, errorMessage, onCite, quote, subtitle, multiple, initialMessages }: Props & { subtitle: string; multiple: boolean; initialMessages: PedeefMessage[] }) {
  const [input, setInput] = useState("");
  const textarea = useRef<HTMLTextAreaElement>(null);
  const queryClient = useQueryClient();
  const isReady = status === "ready";

  const chat = useChat<PedeefMessage>({
    id: chatId,
    messages: initialMessages,
    transport: new DefaultChatTransport({
      api: `/api/chat/${chatId}/messages`,
      // History is stored server-side, so only the new message travels. On "Buat ulang" the
      // server answers its own copy of the last question.
      prepareSendMessagesRequest: ({ messages, trigger }) => ({ body: { message: messages[messages.length - 1], trigger } }),
    }),
    onError: (error) => {
      console.error("AI response error:", error);
      toast.error(readableError(error));
      queryClient.invalidateQueries({ queryKey: ["usage"] });
    },
    // The question is counted as soon as it is stored, so refresh the quota after each answer.
    onFinish: () => queryClient.invalidateQueries({ queryKey: ["usage"] }),
  });

  const isBusy = chat.status === "submitted" || chat.status === "streaming";

  const suggestions = useQuery({
    queryKey: ["suggestions", chatId],
    queryFn: async (): Promise<string[]> => {
      const res = await fetch(`/api/chat/${chatId}/suggestions`);
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data?.questions) ? data.questions.filter((item: unknown) => typeof item === "string") : [];
    },
    enabled: isReady && chat.messages.length === 0,
    staleTime: Infinity,
    retry: false,
  });
  const starters = suggestions.data?.length ? suggestions.data : GENERIC_QUESTIONS;

  // A new quote from the viewer replaces the draft with the quote, ready for the question.
  // Starts unset, so a quote picked while the history was still loading is applied on mount.
  const [quoteNonce, setQuoteNonce] = useState<number>();
  if (quote && quote.nonce !== quoteNonce) {
    setQuoteNonce(quote.nonce);
    setInput(quoteBlock(quote));
  }
  useEffect(() => {
    const element = textarea.current;
    if (!quote || !element) return;
    element.focus();
    element.setSelectionRange(element.value.length, element.value.length);
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, MAX_TEXTAREA_HEIGHT)}px`;
  }, [quote]);

  function fitTextarea() {
    const element = textarea.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, MAX_TEXTAREA_HEIGHT)}px`;
  }

  function send(text: string) {
    const question = text.trim();
    if (!question || isBusy || !isReady) return;
    if (question.length > MAX_MESSAGE_CHARS) {
      toast.error(`Pertanyaan maksimal ${MAX_MESSAGE_CHARS} karakter.`);
      return;
    }
    chat.sendMessage({ text: question });
    setInput("");
    requestAnimationFrame(fitTextarea);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    send(input);
  }

  const empty = isReady ? (
    <div className="flex h-full flex-col justify-center text-center">
      <p className="mb-1 text-sm font-bold text-ink">{multiple ? "Tanya apa saja tentang dokumen-dokumen ini" : "Tanya apa saja tentang dokumen ini"}</p>
      <p className="mx-auto max-w-xs text-xs leading-relaxed text-ink-2">
        {multiple
          ? "Setiap jawaban menyebut dokumen dan halaman sumbernya. Klik tanda seperti \u201cdok. 2 hlm. 4\u201d untuk membukanya."
          : "Setiap jawaban menyebut halaman sumbernya. Klik tanda halaman seperti \u201chlm. 4\u201d untuk membukanya di dokumen."}
      </p>
      <div className="mt-5">
        <p className="mb-2 font-mono text-[11px] tracking-wider text-ink-3 uppercase">Coba tanyakan</p>
        {suggestions.isLoading ? (
          <p role="status" className="flex items-center justify-center gap-2 text-xs text-ink-2">
            <Loader className="size-3.5 animate-spin" aria-hidden="true" /> Menyiapkan saran dari isi dokumen…
          </p>
        ) : (
          <ul className="flex flex-col items-center gap-2">
            {starters.map((question) => (
              <li key={question}>
                <button
                  type="button"
                  onClick={() => send(question)}
                  className="min-h-11 rounded-xl border border-line bg-canvas px-3.5 py-2 text-left text-xs font-medium text-ink transition-colors hover:border-brand-ink hover:text-brand-ink sm:min-h-9"
                >
                  {question}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  ) : null;

  return (
    <>
      <PanelHeader
        subtitle={subtitle}
        action={
          <div className="flex items-center">
            <LinkedDocuments chatId={chatId} fileName={fileName} disabled={!isReady} />
            <DownloadButton fileName={fileName} messages={chat.messages.map(toChatMessage)} disabled={isBusy || chat.messages.length === 0} />
            <ClearHistoryButton
              chatId={chatId}
              disabled={isBusy || chat.messages.length === 0}
              onCleared={() => {
                chat.setMessages([]);
                queryClient.setQueryData(["messages", chatId], []);
              }}
            />
          </div>
        }
      />
      <MessageList
        messages={chat.messages.map(toChatMessage)}
        isSending={chat.status === "submitted"}
        streamingId={chat.status === "streaming" ? chat.messages.at(-1)?.id : undefined}
        onCite={onCite}
        onRegenerate={isReady && !isBusy ? () => chat.regenerate() : undefined}
        empty={empty}
      />

      {status === "failed" ? (
        <div role="alert" className="mx-3 mb-2 flex items-start gap-2 rounded-lg border border-danger-line bg-danger-soft px-3 py-2 text-xs text-danger">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage || "Pedeef tidak bisa membaca PDF ini."} Hapus dokumen ini lalu unggah file lain.</span>
        </div>
      ) : !isReady ? (
        <div role="status" className="mx-3 mb-2 flex items-start gap-2 rounded-lg border border-brand-line bg-brand-soft px-3 py-2 text-xs text-brand-ink">
          <Loader className="mt-0.5 size-4 shrink-0 animate-spin" aria-hidden="true" />
          <span>Pedeef sedang membaca dokumenmu. PDF yang panjang atau hasil scan bisa butuh sekitar satu menit.</span>
        </div>
      ) : null}

      <div className="border-t border-line p-3">
        <form onSubmit={onSubmit} className="flex items-end gap-2">
          <label htmlFor="chat-input" className="sr-only">
            Pertanyaan
          </label>
          <textarea
            id="chat-input"
            ref={textarea}
            rows={1}
            value={input}
            onChange={(event) => {
              setInput(event.target.value);
              fitTextarea();
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                send(input);
              }
            }}
            placeholder={isReady ? "Tanyakan isi dokumen ini…" : "Bisa bertanya setelah dokumen siap"}
            disabled={!isReady}
            className="min-h-11 flex-1 resize-none rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-ink placeholder:text-ink-3 focus:border-brand-ink disabled:opacity-60"
          />
          {isBusy ? (
            <button type="button" onClick={() => chat.stop()} aria-label="Hentikan jawaban" className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-ink transition-colors hover:border-brand-ink">
              <Square className="size-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim() || !isReady}
              aria-label="Kirim pertanyaan"
              className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-40"
            >
              <Send className="size-4" aria-hidden="true" />
            </button>
          )}
        </form>
        <p className="mt-1.5 hidden text-[11px] text-ink-3 sm:block">Enter untuk kirim, Shift + Enter untuk baris baru.</p>
      </div>
    </>
  );
}
