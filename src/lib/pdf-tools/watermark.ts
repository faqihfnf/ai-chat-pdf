import { degrees, rgb, StandardFonts } from "pdf-lib";
import type { ProcessedFile } from "@/hooks/usePdfProcessor";
import { loadPdf, PdfToolError } from "./load";

export type WatermarkPosition = "diagonal" | "center" | "top" | "bottom" | "tile";
export type WatermarkOptions = { text: string; opacity: number; fontSize: number; position: WatermarkPosition; color: string };
/** Where one copy of the text goes: its centre in PDF points from the bottom-left, and its angle counter-clockwise. */
export type WatermarkSpot = { x: number; y: number; angle: number };

const MARGIN = 40;
// Helvetica's cap height relative to the font size; used to centre the text vertically.
const CAP_HEIGHT = 0.72;

// Shared by the PDF writer and the on-screen preview so both put the text in the same place.
export function watermarkSpots(position: WatermarkPosition, width: number, height: number, fontSize: number): WatermarkSpot[] {
  const diagonal = (Math.atan2(height, width) * 180) / Math.PI;
  const half = (fontSize * CAP_HEIGHT) / 2;
  switch (position) {
    case "center":
      return [{ x: width / 2, y: height / 2, angle: 0 }];
    case "top":
      return [{ x: width / 2, y: height - MARGIN - half, angle: 0 }];
    case "bottom":
      return [{ x: width / 2, y: MARGIN + half, angle: 0 }];
    case "tile":
      return [0, 1, 2].flatMap((row) => [0, 1].map((col) => ({ x: (width * (col * 2 + 1)) / 4, y: (height * (row * 2 + 1)) / 6, angle: diagonal })));
    default:
      return [{ x: width / 2, y: height / 2, angle: diagonal }];
  }
}

function toColor(hex: string) {
  const value = parseInt(/^#?([0-9a-f]{6})$/i.exec(hex)?.[1] ?? "78716c", 16);
  return rgb(((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255);
}

// Stamps the text on every page.
export async function watermarkPdf(file: File, options: WatermarkOptions): Promise<ProcessedFile> {
  const text = options.text.trim();
  if (!text) throw new PdfToolError("Tulis teks watermark dulu");
  const doc = await loadPdf(file);
  const font = await doc.embedFont(StandardFonts.Helvetica);

  let textWidth: number;
  try {
    textWidth = font.widthOfTextAtSize(text, options.fontSize);
  } catch {
    // The built-in PDF fonts only cover Latin characters (WinAnsi).
    throw new PdfToolError("Teks watermark berisi karakter yang tidak bisa digambar font PDF. Pakai huruf Latin, angka, dan simbol umum.");
  }
  const capHeight = options.fontSize * CAP_HEIGHT;
  const color = toColor(options.color);

  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    for (const spot of watermarkSpots(options.position, width, height, options.fontSize)) {
      // drawText rotates around its start point, so walk back from the centre along the angle.
      const radians = (spot.angle * Math.PI) / 180;
      page.drawText(text, {
        x: spot.x - (textWidth / 2) * Math.cos(radians) + (capHeight / 2) * Math.sin(radians),
        y: spot.y - (textWidth / 2) * Math.sin(radians) - (capHeight / 2) * Math.cos(radians),
        size: options.fontSize,
        font,
        color,
        opacity: options.opacity,
        rotate: degrees(spot.angle),
      });
    }
  }
  return { data: await doc.save(), extension: "pdf" };
}
