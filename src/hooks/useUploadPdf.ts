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
  if (!res.ok) throw new Error(body?.message || "File upload failed");
  return body;
}

export function dropRejectionMessage(rejections: FileRejection[]) {
  const code = rejections[0]?.errors[0]?.code;
  if (code === "file-too-large") return `File is larger than ${MAX_PDF_SIZE_MB} MB`;
  if (code === "too-many-files") return "Upload one PDF at a time";
  return "Only PDF files are supported";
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
      if (!put.ok) throw new Error("Upload to storage failed, please try again");

      setStage("processing");
      await readJson(await fetch(`/api/chat/${chatId}/complete`, { method: "POST" }));
      return { chatId: chatId as string };
    },
    onSuccess: ({ chatId }) => {
      toast.success("Uploaded. Reading your document…");
      router.push(`/dashboard/chat/${chatId}`);
    },
    onError: (err) => {
      console.error(err);
      toast.error(err.message || "File upload failed");
    },
    onSettled: () => {
      setStage(null);
      queryClient.invalidateQueries({ queryKey: ["chats"] });
    },
  });

  return { upload: mutation.mutate, isPending: mutation.isPending, stage };
}
