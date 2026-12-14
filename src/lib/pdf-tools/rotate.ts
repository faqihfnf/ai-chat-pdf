import { degrees } from "pdf-lib";
import type { ProcessedFile } from "@/hooks/usePdfProcessor";
import { loadPdf, PdfToolError } from "./load";
import { parsePageSelection } from "./pages";

// Rotates every page, or only the selected ones ("1-3,5"), clockwise by the given angle.
export async function rotatePdf(file: File, angle: number, selection: "all" | string): Promise<ProcessedFile> {
  if (![90, 180, 270].includes(angle)) throw new PdfToolError("Rotation must be 90, 180 or 270 degrees");
  const doc = await loadPdf(file);
  const pages = doc.getPages();
  const indices = selection === "all" ? pages.map((_, i) => i) : parsePageSelection(selection, pages.length);
  for (const index of indices) {
    const page = pages[index];
    page.setRotation(degrees((page.getRotation().angle + angle) % 360));
  }
  return { data: await doc.save(), extension: "pdf" };
}
