import { degrees, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import type { ProcessedFile } from "@/lib/pdf-tools/types";
import { loadPdf, PdfToolError } from "./load";

export type NumberPosition = "top-left" | "top-center" | "top-right" | "bottom-left" | "bottom-center" | "bottom-right";
export type NumberFormat = "n" | "n-of-total" | "page-n" | "page-n-of-total";
export type PageNumberOptions = { position: NumberPosition; format: NumberFormat; fontSize: number; startAt: number; skipFirst: boolean };

/** Distance from the page edge, in PDF points (about 1 cm). */
export const NUMBER_MARGIN = 28;
const CAP_HEIGHT = 0.72;
const INK = rgb(0.094, 0.094, 0.106);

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

/** Where the text starts on the page as the reader sees it: left edge and baseline, from the bottom-left. */
export function numberSpot(position: NumberPosition, width: number, height: number, textWidth: number, fontSize: number) {
  const [vertical, horizontal] = position.split("-") as ["top" | "bottom", "left" | "center" | "right"];
  const x = horizontal === "left" ? NUMBER_MARGIN : horizontal === "right" ? width - NUMBER_MARGIN - textWidth : (width - textWidth) / 2;
  const y = vertical === "top" ? height - NUMBER_MARGIN - fontSize * CAP_HEIGHT : NUMBER_MARGIN;
  return { x, y };
}

// Pages can carry a /Rotate. Positions are worked out on the page as displayed, then mapped
// back to the page's own coordinates, so a number set to "bottom" stays at the visual bottom.
function drawOnVisualPage(page: PDFPage, draw: (visualWidth: number, visualHeight: number) => { x: number; y: number }, text: string, size: number, font: PDFFont) {
  const box = page.getCropBox();
  const rotation = ((page.getRotation().angle % 360) + 360) % 360;
  const sideways = rotation === 90 || rotation === 270;
  const { x: vx, y: vy } = draw(sideways ? box.height : box.width, sideways ? box.width : box.height);

  let x = vx;
  let y = vy;
  if (rotation === 90) [x, y] = [box.width - vy, vx];
  else if (rotation === 180) [x, y] = [box.width - vx, box.height - vy];
  else if (rotation === 270) [x, y] = [vy, box.height - vx];

  page.drawText(text, { x: box.x + x, y: box.y + y, size, font, color: INK, rotate: degrees(rotation) });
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
    const textWidth = font.widthOfTextAtSize(text, options.fontSize);
    drawOnVisualPage(page, (width, height) => numberSpot(options.position, width, height, textWidth, options.fontSize), text, options.fontSize, font);
  });

  const numbered = labels.filter(Boolean).length;
  return { data: await doc.save(), extension: "pdf", message: `${numbered} dari ${pages.length} halaman diberi nomor.` };
}

/** Each page's size as displayed (crop box, after /Rotate), for the on-screen preview. */
export function visualPageSizes(pages: PDFPage[]) {
  return pages.map((page) => {
    const { width, height } = page.getCropBox();
    const sideways = Math.abs(page.getRotation().angle) % 180 === 90;
    return sideways ? { width: height, height: width } : { width, height };
  });
}
