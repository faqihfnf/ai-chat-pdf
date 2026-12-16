import { PageSizes, PDFDocument } from "pdf-lib";
import type { ProcessedFile } from "@/hooks/usePdfProcessor";
import { PdfToolError } from "./load";

const PADDING = 20;
const MAX_WIDTH = PageSizes.A4[0] - PADDING * 2;
const MAX_HEIGHT = PageSizes.A4[1] - PADDING * 2;

// Identified by signature rather than file.type, which some systems leave empty.
function imageKind(bytes: Uint8Array) {
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  return null;
}

// One page per image, in order. Images larger than A4 are scaled down to fit; each page
// is sized to its image plus a small margin.
export async function imagesToPdf(files: File[]): Promise<ProcessedFile> {
  const doc = await PDFDocument.create();
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const kind = imageKind(bytes);
    if (!kind) throw new PdfToolError(`"${file.name}" bukan gambar JPG atau PNG`);

    let image;
    try {
      image = kind === "png" ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
    } catch {
      throw new PdfToolError(`"${file.name}" tidak bisa dibaca. Pastikan file-nya gambar yang valid.`);
    }

    const scale = Math.min(1, MAX_WIDTH / image.width, MAX_HEIGHT / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    doc.addPage([width + PADDING * 2, height + PADDING * 2]).drawImage(image, { x: PADDING, y: PADDING, width, height });
  }
  return { data: await doc.save(), extension: "pdf" };
}
