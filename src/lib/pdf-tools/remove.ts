import type { ProcessedFile } from "@/hooks/usePdfProcessor";
import { loadPdf, PdfToolError } from "./load";

// Removes the pages at the given 0-based indices; at least one page must remain.
export async function removePages(file: File, indices: number[]): Promise<ProcessedFile> {
  const doc = await loadPdf(file);
  const unique = [...new Set(indices)].sort((a, b) => a - b);
  if (unique.length === 0) throw new PdfToolError("Pilih minimal 1 halaman untuk dihapus");
  if (unique.length >= doc.getPageCount()) throw new PdfToolError("Semua halaman tidak bisa dihapus, sisakan minimal 1 halaman");
  // Remove from the end so earlier indices stay valid.
  for (const index of unique.reverse()) doc.removePage(index);
  return { data: await doc.save(), extension: "pdf" };
}
