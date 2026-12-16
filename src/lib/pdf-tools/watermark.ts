import { degrees, rgb, StandardFonts, type RGB } from "pdf-lib";
import type { ProcessedFile } from "@/hooks/usePdfProcessor";
import { loadPdf, PdfToolError } from "./load";

export type WatermarkOptions = { text: string; opacity: number; fontSize: number; position: string; color: string };

const NAMED_COLORS: Record<string, RGB> = {
  red: rgb(1, 0, 0),
  blue: rgb(0, 0, 1),
  green: rgb(0, 1, 0),
  black: rgb(0, 0, 0),
  gray: rgb(0.5, 0.5, 0.5),
  white: rgb(1, 1, 1),
};
const MARGIN = 50;

function toColor(color: string) {
  const hex = /^#?([0-9a-f]{6})$/i.exec(color)?.[1];
  if (!hex) return NAMED_COLORS[color] ?? NAMED_COLORS.red;
  const value = parseInt(hex, 16);
  return rgb(((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255);
}

// Stamps the text on every page. "default" is a 45° diagonal from near the bottom-left corner.
export async function watermarkPdf(file: File, options: WatermarkOptions): Promise<ProcessedFile> {
  const text = options.text.trim() || "WATERMARK";
  const doc = await loadPdf(file);
  const font = await doc.embedFont(StandardFonts.Helvetica);

  let textWidth: number;
  try {
    textWidth = font.widthOfTextAtSize(text, options.fontSize);
  } catch {
    // The built-in PDF fonts only cover Latin characters (WinAnsi).
    throw new PdfToolError("Teks watermark berisi karakter yang tidak bisa digambar font PDF. Pakai huruf Latin, angka, dan simbol umum.");
  }
  const textHeight = font.heightAtSize(options.fontSize);
  const color = toColor(options.color);

  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    const positions: Record<string, [number, number]> = {
      "top-left": [MARGIN, height - MARGIN],
      "top-right": [width - textWidth - MARGIN, height - MARGIN],
      "bottom-left": [MARGIN, MARGIN],
      "bottom-right": [width - textWidth - MARGIN, MARGIN],
      center: [(width - textWidth) / 2, (height - textHeight) / 2],
    };
    const [x, y] = positions[options.position] ?? [100, 100];
    page.drawText(text, {
      x,
      y,
      size: options.fontSize,
      font,
      color,
      opacity: options.opacity,
      rotate: options.position in positions ? undefined : degrees(45),
    });
  }
  return { data: await doc.save(), extension: "pdf" };
}
