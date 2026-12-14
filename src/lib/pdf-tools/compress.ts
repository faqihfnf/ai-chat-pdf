import type { ProcessedFile } from "@/hooks/usePdfProcessor";
import { formatFileSize } from "@/lib/format-file-size";
import { PdfToolError } from "./load";

export type CompressionLevel = "low" | "recommended" | "extreme";

async function readJson(res: Response, fallback: string) {
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new PdfToolError(body?.message || fallback);
  return body;
}

// Compression needs iLovePDF, so unlike the other tools it runs on the server: the PDF goes
// to R2 through a presigned URL, the server compresses it and returns a download URL.
export async function compressPdf(file: File, level: CompressionLevel): Promise<ProcessedFile> {
  const { runId, uploadUrl, contentType } = await readJson(
    await fetch("/api/tools/compress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileName: file.name, fileSize: file.size, contentType: "application/pdf" }),
    }),
    "Could not start compression",
  );

  const upload = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": contentType }, body: file });
  if (!upload.ok) throw new PdfToolError("Upload failed. Please try again.");

  const { downloadUrl, originalSize, compressedSize } = await readJson(
    await fetch(`/api/tools/compress/${runId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ level }),
    }),
    "Compression failed",
  );

  const download = await fetch(downloadUrl);
  if (!download.ok) throw new PdfToolError("Could not download the compressed PDF. Please try again.");

  const saved = originalSize - compressedSize;
  const message =
    saved > 0
      ? `Reduced by ${Math.round((saved / originalSize) * 100)}% (${formatFileSize(originalSize)} → ${formatFileSize(compressedSize)})`
      : "This PDF is already well compressed, so the size did not go down.";
  return { data: await download.blob(), extension: "pdf", message };
}
