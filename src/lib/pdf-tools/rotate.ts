import { degrees } from "pdf-lib";
import type { ProcessedFile } from "@/hooks/usePdfProcessor";
import { loadPdf, PdfToolError } from "./load";

export const normalizeAngle = (angle: number) => ((angle % 360) + 360) % 360;

// Rotates each page clockwise by its own angle (rotations[i] for page i, a multiple of 90),
// on top of whatever rotation the page already has.
export async function rotatePdf(file: File, rotations: number[]): Promise<ProcessedFile> {
  if (rotations.some((angle) => angle % 90 !== 0)) throw new PdfToolError("Rotasi harus kelipatan 90 derajat");
  const doc = await loadPdf(file);
  doc.getPages().forEach((page, index) => {
    const angle = normalizeAngle(rotations[index] ?? 0);
    if (angle) page.setRotation(degrees(normalizeAngle(page.getRotation().angle + angle)));
  });
  return { data: await doc.save(), extension: "pdf" };
}
