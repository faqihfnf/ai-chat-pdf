"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import type { PublicChat } from "@/lib/public-chat";

type ChatStatus = Pick<PublicChat, "id" | "status" | "pageCount" | "errorMessage">;

const POLL_INTERVAL_MS = 3000;

export function isSettled(status: PublicChat["status"] | undefined) {
  return status === "ready" || status === "failed";
}

// Polls a chat's ingestion status until it is ready or failed. Each poll also advances
// ingestion on the server, so this hook is what drives a document to "ready".
export function useChatStatus(chatId: string) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["chat-status", chatId],
    queryFn: async (): Promise<ChatStatus> => {
      const res = await fetch(`/api/chat/${chatId}/status`);
      if (!res.ok) throw new Error("Failed to check document status");
      return res.json();
    },
    refetchInterval: (q) => (isSettled(q.state.data?.status) ? false : POLL_INTERVAL_MS),
    refetchOnWindowFocus: false,
  });

  const status = query.data?.status;
  // Refresh the sidebar list once the document settles so its badge updates.
  useEffect(() => {
    if (isSettled(status)) queryClient.invalidateQueries({ queryKey: ["chats"], exact: true });
  }, [status, queryClient]);

  return { status, pageCount: query.data?.pageCount ?? null, errorMessage: query.data?.errorMessage ?? null, isLoading: query.isLoading };
}
