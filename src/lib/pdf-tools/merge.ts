import { PDFDocument } from "pdf-lib";
import type { ProcessedFile } from "@/hooks/usePdfProcessor";
import { loadPdf, PdfToolError } from "./load";

// Concatenates the PDFs in the given order.
export async function mergePdfs(files: File[]): Promise<ProcessedFile> {
  if (files.length < 2) throw new PdfToolError("Perlu minimal 2 file PDF untuk digabungkan");
  const merged = await PDFDocument.create();
  for (const file of files) {
    const source = await loadPdf(file);
    const pages = await merged.copyPages(source, source.getPageIndices());
    pages.forEach((page) => merged.addPage(page));
  }
  return { data: await merged.save(), extension: "pdf" };
}
