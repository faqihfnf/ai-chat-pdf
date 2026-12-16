import type { ProcessedFile } from "@/lib/pdf-tools/types";
import { loadPdf, PdfToolError } from "./load";

// Puts the pages in the given order (order[i] is the 0-based source index of the new page i).
// Pages are moved within the same document rather than copied into a new one, so bookmarks,
// metadata and form fields survive.
export async function reorderPages(file: File, order: number[]): Promise<ProcessedFile> {
  const doc = await loadPdf(file);
  const pages = doc.getPages();
  const isPermutation = order.length === pages.length && new Set(order).size === order.length && order.every((index) => Number.isInteger(index) && index >= 0 && index < pages.length);
  if (!isPermutation) throw new PdfToolError("Urutan halaman tidak lengkap. Muat ulang file lalu coba lagi.");
  for (let index = pages.length - 1; index >= 0; index--) doc.removePage(index);
  order.forEach((index) => doc.addPage(pages[index]));
  return { data: await doc.save(), extension: "pdf" };
}
