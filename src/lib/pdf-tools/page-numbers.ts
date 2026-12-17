import { StandardFonts } from "pdf-lib";
import type { ProcessedFile } from "@/lib/pdf-tools/types";
import { loadPdf, PdfToolError } from "./load";
import { drawTextAt, type TextPosition } from "./page-text";

export type NumberFormat = "n" | "n-of-total" | "page-n" | "page-n-of-total";
export type PageNumberOptions = { position: TextPosition; format: NumberFormat; fontSize: number; startAt: number; skipFirst: boolean };

export function formatNumber(format: NumberFormat, number: number, last: number) {
  switch (format) {
    case "n-of-total":
      return `${number} / ${last}`;
    case "page-n":
      return `Halaman ${number}`;
    case "page-n-of-total":
      return `Halaman ${number} dari ${last}`;
    default:
      return `${number}`;
  }
}

/** The number printed on each page (null for a skipped cover), and the last number used. */
export function pageLabels(pageCount: number, { format, startAt, skipFirst }: Pick<PageNumberOptions, "format" | "startAt" | "skipFirst">) {
  const numbered = skipFirst ? pageCount - 1 : pageCount;
  const last = startAt + numbered - 1;
  return Array.from({ length: pageCount }, (_, index) => (skipFirst && index === 0 ? null : formatNumber(format, startAt + index - (skipFirst ? 1 : 0), last)));
}

export async function addPageNumbers(file: File, options: PageNumberOptions): Promise<ProcessedFile> {
  if (!Number.isInteger(options.startAt) || options.startAt < 0) throw new PdfToolError("Nomor awal harus bilangan bulat, 0 atau lebih.");
  const doc = await loadPdf(file);
  const pages = doc.getPages();
  if (options.skipFirst && pages.length < 2) throw new PdfToolError("PDF ini hanya 1 halaman, jadi tidak ada yang diberi nomor kalau halaman pertama dilewati.");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const labels = pageLabels(pages.length, options);

  pages.forEach((page, index) => {
    const text = labels[index];
    if (!text) return;
    drawTextAt(page, options.position, text, options.fontSize, font);
  });

  const numbered = labels.filter(Boolean).length;
  return { data: await doc.save(), extension: "pdf", message: `${numbered} dari ${pages.length} halaman diberi nomor.` };
}
