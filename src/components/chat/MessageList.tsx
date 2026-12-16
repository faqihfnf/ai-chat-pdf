"use client";

import { useEffect, useRef } from "react";
import type { CitationSource } from "@/lib/citations";
import MarkdownMessage from "./MarkdownMessage";

export type ChatMessage = { id: string; role: "user" | "assistant"; content: string; sources?: CitationSource[] | null };

type Props = {
  messages: ChatMessage[];
  /** Shows the typing indicator until the first token arrives. */
  isSending: boolean;
  onCite?: (page: number, sources: CitationSource[]) => void;
  /** Shown when there are no messages yet. */
  empty?: React.ReactNode;
};

function AssistantLabel() {
  return <p className="mb-1 font-mono text-[10px] font-semibold tracking-wider text-brand-ink uppercase">Pedeef</p>;
}

export default function MessageList({ messages, isSending, onCite, empty }: Props) {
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
          {messages.map((message) =>
            message.role === "user" ? (
              <div key={message.id} className="flex justify-end">
                {/* User text is shown verbatim, never parsed. */}
                <p className="max-w-[85%] rounded-2xl rounded-br-md border border-line bg-subtle px-3.5 py-2 text-sm leading-relaxed break-words whitespace-pre-wrap text-ink">{message.content}</p>
              </div>
            ) : (
              <div key={message.id} className="max-w-full text-ink">
                <AssistantLabel />
                <MarkdownMessage content={message.content} onCite={onCite && ((page) => onCite(page, message.sources ?? []))} />
              </div>
            )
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
