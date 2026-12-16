import { PDFDocument } from "pdf-lib";
import type { ProcessedFile } from "@/hooks/usePdfProcessor";
import { loadPdf, PdfToolError } from "./load";

export type SplitMethod = "pages" | "range" | "single" | "specific";
type Part = { name: string; indices: number[] };

const range = (start: number, end: number) => Array.from({ length: end - start + 1 }, (_, i) => start + i);

function parsePageNumber(text: string, totalPages: number) {
  const page = Number(text.trim());
  if (!Number.isInteger(page) || page < 1 || page > totalPages) {
    throw new PdfToolError(`Halaman "${text.trim()}" tidak ada di antara 1 dan ${totalPages}`);
  }
  return page;
}

// Turns the method and its value ("2", "1-3,4-6", "1,3,5") into the parts to extract.
function planParts(method: SplitMethod, value: string, totalPages: number): Part[] {
  switch (method) {
    case "pages": {
      const size = Number(value);
      if (!Number.isInteger(size) || size < 1) throw new PdfToolError("Halaman per file harus bilangan bulat, minimal 1");
      const parts: Part[] = [];
      for (let start = 1; start <= totalPages; start += size) {
        const end = Math.min(start + size - 1, totalPages);
        parts.push({ name: `pages_${start}-${end}`, indices: range(start - 1, end - 1) });
      }
      return parts;
    }
    case "range":
      return value.split(",").filter((item) => item.trim()).map((item) => {
        const [startText, endText = startText] = item.split("-");
        const start = parsePageNumber(startText, totalPages);
        const end = parsePageNumber(endText, totalPages);
        if (start > end) throw new PdfToolError(`Rentang "${item.trim()}" dimulai setelah akhirnya`);
        return { name: `pages_${start}-${end}`, indices: range(start - 1, end - 1) };
      });
    case "single":
      return range(1, totalPages).map((page) => ({ name: `page_${page}`, indices: [page - 1] }));
    case "specific":
      return value.split(",").filter((item) => item.trim()).map((item) => {
        const page = parsePageNumber(item, totalPages);
        return { name: `page_${page}`, indices: [page - 1] };
      });
  }
}

// One part downloads as a PDF; several are zipped together.
export async function splitPdf(file: File, method: SplitMethod, value: string): Promise<ProcessedFile> {
  const source = await loadPdf(file);
  const parts = planParts(method, value, source.getPageCount());
  if (parts.length === 0) throw new PdfToolError("Tidak ada rentang halaman yang valid untuk dipisah");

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
