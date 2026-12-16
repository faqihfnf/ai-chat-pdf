import type { ProcessedFile } from "@/hooks/usePdfProcessor";
import { loadPdf, PdfToolError } from "./load";
import { parsePageSelection } from "./pages";

// Removes the selected pages ("1,3,5-7"); at least one page must remain.
export async function removePages(file: File, selection: string): Promise<ProcessedFile> {
  const doc = await loadPdf(file);
  const indices = parsePageSelection(selection, doc.getPageCount());
  if (indices.length >= doc.getPageCount()) throw new PdfToolError("Semua halaman tidak bisa dihapus, sisakan minimal 1 halaman");
  // Remove from the end so earlier indices stay valid.
  for (const index of [...indices].reverse()) doc.removePage(index);
  return { data: await doc.save(), extension: "pdf" };
}
