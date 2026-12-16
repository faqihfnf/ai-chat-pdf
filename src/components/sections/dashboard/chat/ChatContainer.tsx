"use client";
import { Button } from "@/components/ui/button";
import { Send, BotMessageSquare, LayoutDashboard, Loader, AlertCircle, Square } from "lucide-react";
import { FormEvent, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import type { PublicChat } from "@/lib/public-chat";
import { toast } from "sonner";
import Link from "next/link";
import MessageList, { type ChatMessage } from "./MessageList";
import type { CitationSource, MessageMetadata } from "@/lib/citations";

type PedeefMessage = UIMessage<MessageMetadata>;

type Props = {
  chatId: string;
  status: PublicChat["status"] | undefined;
  errorMessage: string | null;
  onCite?: (page: number, sources: CitationSource[]) => void;
};

const MAX_MESSAGE_CHARS = 4000;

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
  return "Failed to get AI response";
}

export default function ChatContainer({ chatId, status, errorMessage, onCite }: Props) {
  const history = useQuery({
    queryKey: ["messages", chatId],
    queryFn: async (): Promise<ChatMessage[]> => {
      const res = await fetch(`/api/chat/${chatId}/messages`);
      if (!res.ok) throw new Error("Failed to fetch messages");
      return res.json();
    },
    // useChat reads these once and owns the conversation after that, so never refetch while
    // mounted, and drop the cache on unmount so returning to the chat loads the latest turns.
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Header */}
      <div className="border-b border-slate-200 bg-white p-2">
        <div className="flex items-center gap-3 justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
              <BotMessageSquare className="w-5 h-5 text-orange-600" />
            </div>
            <h2 className="font-semibold text-lg text-slate-900">Chat with AI</h2>
          </div>
          <Link href="/chat">
            <Button size={"icon"} className="bg-green-500 hover:bg-green-600" aria-label="Back to dashboard">
              <LayoutDashboard />
            </Button>
          </Link>
        </div>
      </div>

      {history.error ? (
        <div className="flex flex-1 items-center justify-center">
          <div className="text-center p-6">
            <div className="text-red-500 text-lg font-semibold mb-2">Error Loading Chat</div>
            <p className="text-slate-600">{history.error.message}</p>
          </div>
        </div>
      ) : history.data ? (
        // Keyed by chat so switching documents starts a fresh conversation state.
        <ChatPanel key={chatId} chatId={chatId} initialMessages={history.data.map(toUIMessage)} status={status} errorMessage={errorMessage} onCite={onCite} />
      ) : (
        <MessageList messages={[]} isSending={false} isLoading />
      )}
    </div>
  );
}

function ChatPanel({ chatId, initialMessages, status, errorMessage, onCite }: Props & { initialMessages: PedeefMessage[] }) {
  const [input, setInput] = useState("");
  const isReady = status === "ready";

  const chat = useChat<PedeefMessage>({
    id: chatId,
    messages: initialMessages,
    transport: new DefaultChatTransport({
      api: `/api/chat/${chatId}/messages`,
      // History is stored server-side, so only the new message travels.
      prepareSendMessagesRequest: ({ messages }) => ({ body: { message: messages[messages.length - 1] } }),
    }),
    onError: (error) => {
      console.error("AI response error:", error);
      toast.error(readableError(error));
    },
  });

  const isBusy = chat.status === "submitted" || chat.status === "streaming";

  const resetTextareaHeight = () => {
    const textarea = document.querySelector("textarea");
    if (textarea) textarea.style.height = "40px"; // matches the h-10 send button
  };

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const text = input.trim();
    if (!text || isBusy || !isReady) return;
    if (text.length > MAX_MESSAGE_CHARS) {
      toast.error(`Messages are limited to ${MAX_MESSAGE_CHARS} characters`);
      return;
    }
    chat.sendMessage({ text });
    setInput("");
    resetTextareaHeight();
  }

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    const target = e.target;
    target.style.height = "auto";
    target.style.height = Math.min(Math.max(target.scrollHeight, 40), 100) + "px"; // Min 40px, max 100px
  };

  return (
    <>
      {/* Messages. The typing dots show until the first token arrives. */}
      <MessageList messages={chat.messages.map(toChatMessage)} isSending={chat.status === "submitted"} isLoading={false} onCite={onCite} />

      {status === "failed" ? (
        <div role="alert" className="mx-2 mb-2 flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMessage || "We could not read this PDF."} Delete it and upload another file.</span>
        </div>
      ) : !isReady ? (
        <div role="status" className="mx-2 mb-2 flex items-center gap-2 rounded-md border border-orange-200 bg-orange-50 px-3 py-2 text-sm text-orange-800">
          <Loader className="h-4 w-4 shrink-0 animate-spin" />
          <span>Reading your document. This can take a minute for long or scanned PDFs.</span>
        </div>
      ) : null}

      {/* Input Form */}
      <div className="border-t border-slate-200 bg-white p-2">
        <form onSubmit={handleSubmit} className="flex items-end gap-2 mt-1">
          <div className="flex-1 -mb-1">
            <textarea
              value={input}
              onChange={handleTextareaChange}
              placeholder={isReady ? "Type your message here..." : "Available once the document is ready"}
              disabled={isBusy || !isReady}
              aria-label="Message"
              className="w-full h-10 py-2 px-3 border border-slate-300 rounded-md resize-none focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 disabled:bg-slate-100 overflow-hidden"
              rows={1}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit(e as unknown as FormEvent<HTMLFormElement>);
                }
              }}
            />
          </div>
          {isBusy ? (
            <Button type="button" onClick={() => chat.stop()} aria-label="Stop answer" className="bg-slate-500 hover:bg-slate-600 mb-0.5 text-white h-10 w-10 p-0 flex-shrink-0">
              <Square className="w-4 h-4" />
            </Button>
          ) : (
            <Button type="submit" disabled={!input.trim() || !isReady} aria-label="Send message" className="bg-orange-500 hover:bg-orange-600 mb-0.5 text-white h-10 w-10 p-0 flex-shrink-0">
              <Send className="w-4 h-4" />
            </Button>
          )}
        </form>
        <p className="text-[11px] text-slate-400">Press Enter to Send Chat. Shift + Enter for New Line</p>
      </div>
    </>
  );
}
