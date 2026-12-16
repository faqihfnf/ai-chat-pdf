import { PDFDocument } from "pdf-lib";
import type { ProcessedFile } from "@/hooks/usePdfProcessor";
import { loadPdf, PdfToolError } from "./load";
import { formatPageSelection, parsePageSelection } from "./pages";

export type SplitMode = "extract" | "ranges" | "every";
export type SplitPart = { name: string; indices: number[] };

const fileLabel = (text: string) => `halaman_${text.replace(/\s/g, "").replace(/,/g, "_")}`;

/**
 * Decides which output files a split makes. "extract" puts the selected pages in one file,
 * "ranges" makes one file per comma-separated item ("1-3, 4-6"), "every" one file per page.
 */
export function planSplit(mode: SplitMode, input: { selected: number[]; ranges: string }, totalPages: number): SplitPart[] {
  switch (mode) {
    case "extract":
      if (input.selected.length === 0) throw new PdfToolError("Pilih minimal 1 halaman");
      return [{ name: fileLabel(formatPageSelection(input.selected)), indices: input.selected }];
    case "ranges": {
      const items = input.ranges.split(",").map((item) => item.trim()).filter(Boolean);
      if (items.length === 0) throw new PdfToolError("Tulis rentang halaman, misalnya 1-3, 4-6");
      return items.map((item) => ({ name: fileLabel(item), indices: parsePageSelection(item, totalPages) }));
    }
    case "every":
      return Array.from({ length: totalPages }, (_, index) => ({ name: `halaman_${index + 1}`, indices: [index] }));
  }
}

// One part downloads as a PDF; several are zipped together.
export async function splitPdf(file: File, parts: SplitPart[]): Promise<ProcessedFile> {
  if (parts.length === 0) throw new PdfToolError("Tidak ada halaman yang dipisah");
  const source = await loadPdf(file);

  const outputs: { name: string; data: Uint8Array }[] = [];
  for (const part of parts) {
    const doc = await PDFDocument.create();
    (await doc.copyPages(source, part.indices)).forEach((page) => doc.addPage(page));
    outputs.push({ name: `${part.name}.pdf`, data: await doc.save() });
  }
  if (outputs.length === 1) return { data: outputs[0].data, extension: "pdf" };

  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  outputs.forEach((output) => zip.file(output.name, output.data));
  return { data: await zip.generateAsync({ type: "uint8array" }), extension: "zip" };
}
