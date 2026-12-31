"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import type { CitationSource } from "@/lib/citations";
import MarkdownMessage from "./MarkdownMessage";

export type ChatMessage = { id: string; role: "user" | "assistant"; content: string; sources?: CitationSource[] | null };

type Props = {
  messages: ChatMessage[];
  /** Shows the typing indicator until the first token arrives. */
  isSending: boolean;
  /** The answer still streaming in; its actions stay hidden until it is complete. */
  streamingId?: string;
  onCite?: (page: number, sources: CitationSource[], document: number, claim?: string) => void;
  /** Answers the last question again; offered only when nothing is in flight. */
  onRegenerate?: () => void;
  /** Shown when there are no messages yet. */
  empty?: React.ReactNode;
};

export const answerAction = "inline-flex h-11 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-ink-2 transition-colors hover:bg-subtle hover:text-ink disabled:opacity-40 sm:h-8";

// Copies the answer as written (Markdown, with its [hlm. N] citations), which pastes cleanly into notes.
function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      toast.error("Jawaban gagal disalin. Blok teksnya lalu salin manual.");
    }
  }

  return (
    <button type="button" onClick={copy} className={answerAction}>
      {copied ? <Check className="size-3.5 text-brand-ink" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
      <span aria-live="polite">{copied ? "Tersalin" : "Salin"}</span>
    </button>
  );
}

function AssistantLabel() {
  return <p className="mb-1 font-mono text-[10px] font-semibold tracking-wider text-brand-ink uppercase">Pedeef</p>;
}

export default function MessageList({ messages, isSending, streamingId, onCite, onRegenerate, empty }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const lastContent = messages.at(-1)?.content;

  // Follow the answer as it streams in.
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [messages.length, lastContent, isSending]);

  return (
    <div ref={scroller} role="log" aria-label="Percakapan" className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
      {messages.length === 0 && !isSending ? (
        empty
      ) : (
        <div className="space-y-5">
          {messages.map((message, index) =>
            message.role === "user" ? (
              <div key={message.id} className="flex justify-end">
                {/* User text is shown verbatim, never parsed. */}
                <p className="max-w-[85%] rounded-2xl rounded-br-md border border-line bg-subtle px-3.5 py-2 text-sm leading-relaxed break-words whitespace-pre-wrap text-ink">{message.content}</p>
              </div>
            ) : (
              <div key={message.id} className="max-w-full text-ink">
                <AssistantLabel />
                <MarkdownMessage content={message.content} sources={message.sources} onCite={onCite && ((page, document, claim) => onCite(page, message.sources ?? [], document, claim))} />
                {message.id !== streamingId && message.content.trim() && (
                  <div className="mt-1.5 flex items-center gap-1">
                    <CopyButton text={message.content} />
                    {onRegenerate && index === messages.length - 1 && (
                      <button type="button" onClick={onRegenerate} className={answerAction}>
                        <RefreshCw className="size-3.5" aria-hidden="true" />
                        Buat ulang
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          )}
          {onRegenerate && !isSending && messages.at(-1)?.role === "user" && (
            <p className="flex flex-wrap items-center gap-x-2 text-xs text-ink-2">
              Pertanyaan ini belum terjawab.
              <button type="button" onClick={onRegenerate} className={answerAction}>
                <RefreshCw className="size-3.5" aria-hidden="true" />
                Coba lagi
              </button>
            </p>
          )}
          {isSending && (
            <div role="status">
              <AssistantLabel />
              <p className="flex items-center gap-1.5 text-sm text-ink-2">
                <span className="flex gap-1" aria-hidden="true">
                  <span className="size-1.5 animate-pulse rounded-full bg-brand-ink" />
                  <span className="size-1.5 animate-pulse rounded-full bg-brand-ink [animation-delay:150ms]" />
                  <span className="size-1.5 animate-pulse rounded-full bg-brand-ink [animation-delay:300ms]" />
                </span>
                Mencari jawaban di dokumen…
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
