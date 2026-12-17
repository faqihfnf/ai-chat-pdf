import type { ProcessedFile } from "@/lib/pdf-tools/types";
import { loadPdf, PdfToolError } from "./load";
import { visualPageSizes, visualToPage } from "./page-text";

/**
 * One copy of the signature. page is 0-based. x, y and width are fractions of the page as
 * displayed, measured from its top-left; the height follows from the image's aspect ratio.
 */
export type SignaturePlacement = { page: number; x: number; y: number; width: number };

export type SignatureImage = { png: Uint8Array; width: number; height: number };

export const MAX_PLACEMENTS = 50;

export async function signPdf(file: File, signature: SignatureImage, placements: SignaturePlacement[]): Promise<ProcessedFile> {
  if (placements.length === 0) throw new PdfToolError("Tempel tanda tangan di minimal 1 halaman.");
  if (placements.length > MAX_PLACEMENTS) throw new PdfToolError(`Maksimal ${MAX_PLACEMENTS} tanda tangan sekali proses.`);

  const doc = await loadPdf(file);
  const pages = doc.getPages();
  const sizes = visualPageSizes(pages);
  const image = await doc.embedPng(signature.png);
  const aspect = signature.height / signature.width;

  for (const placement of placements) {
    const page = pages[placement.page];
    if (!page) throw new PdfToolError(`Halaman ${placement.page + 1} tidak ada di PDF ini.`);
    const { width: pageWidth, height: pageHeight } = sizes[placement.page];
    const width = placement.width * pageWidth;
    const height = width * aspect;
    // Visual bottom-left corner of the image, from the page's visual bottom-left.
    const left = placement.x * pageWidth;
    const bottom = pageHeight - placement.y * pageHeight - height;
    page.drawImage(image, { ...visualToPage(page, left, bottom), width, height });
  }

  const pageCount = new Set(placements.map((placement) => placement.page)).size;
  return { data: await doc.save(), extension: "pdf", message: `Tanda tangan ditempel ${placements.length} kali di ${pageCount} halaman.` };
}
