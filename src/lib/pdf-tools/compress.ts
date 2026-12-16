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
    "Kompresi tidak bisa dimulai",
  );

  const upload = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": contentType }, body: file });
  if (!upload.ok) throw new PdfToolError("Upload gagal, coba lagi.");

  const { downloadUrl, originalSize, compressedSize } = await readJson(
    await fetch(`/api/tools/compress/${runId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ level }),
    }),
    "Kompresi gagal",
  );

  const download = await fetch(downloadUrl);
  if (!download.ok) throw new PdfToolError("PDF hasil kompresi tidak bisa diunduh, coba lagi.");

  const saved = originalSize - compressedSize;
  const message =
    saved > 0
      ? `Berkurang ${Math.round((saved / originalSize) * 100)}% (${formatFileSize(originalSize)} menjadi ${formatFileSize(compressedSize)})`
      : "PDF ini sudah cukup padat, jadi ukurannya tidak berkurang.";
  return { data: await download.blob(), extension: "pdf", message };
}
