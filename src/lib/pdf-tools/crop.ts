import type { ProcessedFile } from "@/lib/pdf-tools/types";
import { loadPdf, PdfToolError } from "./load";
import { visualPageSizes, visualToPage } from "./page-text";

/** How much to cut from each edge, as a fraction of the page as displayed. */
export type CropMargins = { top: number; right: number; bottom: number; left: number };

/** At least this much of the page must remain on each axis. */
export const MIN_KEEP = 0.1;
export const POINTS_PER_MM = 72 / 25.4;

export function marginsValid({ top, right, bottom, left }: CropMargins) {
  const values = [top, right, bottom, left];
  return values.every((value) => Number.isFinite(value) && value >= 0) && left + right <= 1 - MIN_KEEP && top + bottom <= 1 - MIN_KEEP;
}

// Sets each page's crop box to the area left after the margins. The cut-off content stays in the
// file (viewers and printers just do not show it), which is how every PDF crop tool works
// short of redaction.
export async function cropPdf(file: File, margins: CropMargins, pages?: number[]): Promise<ProcessedFile> {
  if (!marginsValid(margins)) throw new PdfToolError("Area potong terlalu besar. Sisakan minimal 10% halaman di setiap sisi.");
  if (Object.values(margins).every((value) => value === 0)) throw new PdfToolError("Atur area potong dulu. Semua margin masih 0.");

  const doc = await loadPdf(file);
  const all = doc.getPages();
  const sizes = visualPageSizes(all);
  const targets = pages ?? all.map((_, index) => index);

  for (const index of targets) {
    const page = all[index];
    if (!page) throw new PdfToolError(`Halaman ${index + 1} tidak ada di PDF ini.`);
    const { width, height } = sizes[index];
    // The kept area's corners on the page as displayed, from its bottom-left.
    const a = visualToPage(page, margins.left * width, margins.bottom * height);
    const b = visualToPage(page, (1 - margins.right) * width, (1 - margins.top) * height);
    page.setCropBox(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  }

  return { data: await doc.save(), extension: "pdf", message: `${targets.length} dari ${all.length} halaman dipotong.` };
}
