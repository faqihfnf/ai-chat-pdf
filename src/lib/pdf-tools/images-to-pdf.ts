import { PageSizes, PDFDocument } from "pdf-lib";
import type { ProcessedFile } from "@/hooks/usePdfProcessor";
import { PdfToolError } from "./load";

export type PaperSize = "a4" | "letter" | "fit";
export type PaperOrientation = "auto" | "portrait" | "landscape";
export type ImagePdfOptions = { paper: PaperSize; orientation: PaperOrientation; margin: number };

const PAPERS = { a4: PageSizes.A4, letter: PageSizes.Letter } as const;

// Identified by signature rather than file.type, which some systems leave empty.
function imageKind(bytes: Uint8Array) {
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  return null;
}

/** Page size in points for an image of the given size. Shared with the preview. */
export function pageSizeFor(options: ImagePdfOptions, imageWidth: number, imageHeight: number): [number, number] {
  const landscape = options.orientation === "landscape" || (options.orientation === "auto" && imageWidth > imageHeight);
  if (options.paper === "fit") {
    // The image's own shape, scaled down if it is larger than A4.
    const [short, long] = PageSizes.A4;
    const [maxWidth, maxHeight] = landscape ? [long, short] : [short, long];
    const scale = Math.min(1, (maxWidth - options.margin * 2) / imageWidth, (maxHeight - options.margin * 2) / imageHeight);
    return [imageWidth * scale + options.margin * 2, imageHeight * scale + options.margin * 2];
  }
  const [short, long] = PAPERS[options.paper];
  return landscape ? [long, short] : [short, long];
}

// One page per image, in order, the image scaled to fit inside the margins and centred.
export async function imagesToPdf(files: File[], options: ImagePdfOptions): Promise<ProcessedFile> {
  if (files.length === 0) throw new PdfToolError("Pilih minimal 1 gambar");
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

    const [pageWidth, pageHeight] = pageSizeFor(options, image.width, image.height);
    const scale = Math.min((pageWidth - options.margin * 2) / image.width, (pageHeight - options.margin * 2) / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    doc.addPage([pageWidth, pageHeight]).drawImage(image, { x: (pageWidth - width) / 2, y: (pageHeight - height) / 2, width, height });
  }
  return { data: await doc.save(), extension: "pdf" };
}
