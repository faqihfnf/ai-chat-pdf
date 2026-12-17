"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { PublicChat } from "@/lib/public-chat";

async function readError(res: Response, fallback: string) {
  const body = await res.json().catch(() => null);
  return new Error(typeof body?.message === "string" ? body.message : fallback);
}

/** The extra documents a chat searches, with add and remove. Shared by the chat panel and the viewer. */
export function useLinkedDocuments(chatId: string) {
  const queryClient = useQueryClient();
  const key = ["linked", chatId];

  const linked = useQuery({
    queryKey: key,
    queryFn: async (): Promise<PublicChat[]> => {
      const res = await fetch(`/api/chat/${chatId}/documents`);
      if (!res.ok) throw await readError(res, "Daftar dokumen gagal dimuat.");
      return res.json();
    },
  });

  const add = useMutation({
    mutationFn: async (documentId: string): Promise<PublicChat[]> => {
      const res = await fetch(`/api/chat/${chatId}/documents`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ documentId }) });
      if (!res.ok) throw await readError(res, "Dokumen gagal ditambahkan. Coba lagi.");
      return res.json();
    },
    onSuccess: (documents) => queryClient.setQueryData(key, documents),
    onError: (error) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: async (documentId: string) => {
      const res = await fetch(`/api/chat/${chatId}/documents/${documentId}`, { method: "DELETE" });
      if (!res.ok) throw await readError(res, "Dokumen gagal dilepas. Coba lagi.");
      return documentId;
    },
    onSuccess: (documentId) => queryClient.setQueryData<PublicChat[]>(key, (current) => current?.filter((document) => document.id !== documentId)),
    onError: (error) => toast.error(error.message),
  });

  return { linked, add, remove };
}
