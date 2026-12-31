"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import type { PublicChat } from "@/lib/public-chat";

/** The signed-in user's documents, newest first. Shared by the sidebar, the quota and the empty state. */
export function useChats({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ["chats"],
    enabled,
    queryFn: async (): Promise<PublicChat[]> => {
      const res = await fetch("/api/chat");
      if (!res.ok) throw new Error("Daftar dokumen gagal dimuat");
      return res.json();
    },
  });
}

/** Deletes a document; leaves its page first when it is the one open. */
export function useDeleteChat() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { id: openId } = useParams<{ id?: string }>();

  return useMutation({
    mutationFn: async (chatId: string) => {
      const res = await fetch(`/api/chat/${chatId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Dokumen gagal dihapus");
      return chatId;
    },
    onSuccess: (chatId) => {
      toast.success("Dokumen dihapus.");
      if (chatId === openId) router.push("/chat");
      queryClient.invalidateQueries({ queryKey: ["chats"] });
      // The document may be linked into other chats; their lists drop it too.
      queryClient.invalidateQueries({ queryKey: ["linked"] });
    },
    onError: () => toast.error("Dokumen gagal dihapus. Coba lagi."),
  });
}
