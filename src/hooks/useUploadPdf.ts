"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FileRejection } from "react-dropzone";
import { toast } from "sonner";
import { MAX_PDF_SIZE_MB } from "@/lib/upload-limits";

export type UploadStage = "uploading" | "processing";

async function readJson(res: Response) {
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.message || "Upload gagal, coba lagi");
  return body;
}

export function dropRejectionMessage(rejections: FileRejection[]) {
  const code = rejections[0]?.errors[0]?.code;
  if (code === "file-too-large") return `File ini lebih dari ${MAX_PDF_SIZE_MB} MB. Pilih file yang lebih kecil.`;
  if (code === "too-many-files") return "Pilih satu file saja.";
  return "Hanya file PDF yang bisa dibaca.";
}

// Browser → R2 upload: reserve a chat, PUT the file to the presigned URL, then ask the
// server to verify it and start parsing. The chat page then polls until it is ready.
export function useUploadPdf() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [stage, setStage] = useState<UploadStage | null>(null);

  const mutation = useMutation({
    mutationFn: async (file: File) => {
      setStage("uploading");
      const { chatId, uploadUrl, contentType } = await readJson(
        await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fileName: file.name, fileSize: file.size, contentType: "application/pdf" }),
        }),
      );

      const put = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": contentType }, body: file });
      if (!put.ok) throw new Error("Upload ke penyimpanan gagal, coba lagi");

      setStage("processing");
      await readJson(await fetch(`/api/chat/${chatId}/complete`, { method: "POST" }));
      return { chatId: chatId as string };
    },
    onSuccess: ({ chatId }) => {
      toast.success("Terunggah. Pedeef sedang membaca dokumenmu.");
      router.push(`/chat/${chatId}`);
    },
    onError: (err) => {
      console.error(err);
      toast.error(err.message || "Upload gagal, coba lagi");
    },
    onSettled: () => {
      setStage(null);
      queryClient.invalidateQueries({ queryKey: ["chats"] });
    },
  });

  return { upload: mutation.mutate, isPending: mutation.isPending, stage };
}
