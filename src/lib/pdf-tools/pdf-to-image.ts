import type { ProcessedFile } from "@/lib/pdf-tools/types";
import { PdfToolError } from "./load";

export type ImageFormat = "jpg" | "png";
export type ImageQuality = "medium" | "high";

/** Pages per run. Each page is a full-size image held in memory until the ZIP is built. */
export const MAX_IMAGE_PAGES = 100;
// PDF units are 1/72 inch, so scale 2 is 144 dpi and scale 3 is 216 dpi.
export const IMAGE_SCALE: Record<ImageQuality, number> = { medium: 2, high: 3 };
// Mobile Safari refuses canvases above about 16.7 million pixels; stay under it.
const MAX_CANVAS_PIXELS = 16_000_000;

export const IMAGE_FORMATS: Record<ImageFormat, { label: string; mime: string; quality?: number }> = {
  jpg: { label: "JPG", mime: "image/jpeg", quality: 0.9 },
  // PNG is lossless, so text and line art stay sharp; files are larger.
  png: { label: "PNG", mime: "image/png" },
};

function canvasToBlob(canvas: HTMLCanvasElement, format: ImageFormat) {
  const { mime, quality } = IMAGE_FORMATS[format];
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob returned null"))), mime, quality));
}

type Options = { pages: number[]; quality: ImageQuality; format: ImageFormat; baseName: string };

// Renders the chosen pages (0-based) to images with pdf.js. One page downloads as an image,
// several as a ZIP. onProgress reports pages finished so far.
export async function pdfToImages(file: File, { pages, quality, format, baseName }: Options, onProgress?: (done: number) => void): Promise<ProcessedFile> {
  const { label } = IMAGE_FORMATS[format];
  if (pages.length === 0) throw new PdfToolError("Pilih minimal 1 halaman.");
  if (pages.length > MAX_IMAGE_PAGES) throw new PdfToolError(`Maksimal ${MAX_IMAGE_PAGES} halaman sekali proses. Pilih rentang yang lebih kecil.`);

  // Loaded here, not at the top, so pdf.js never runs on the server. Same instance and
  // worker as the thumbnails (react-pdf's).
  const { pdfjs } = await import("react-pdf");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new PdfToolError("Browser ini tidak bisa menggambar halaman. Coba browser lain.");

  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  let pdf: Awaited<typeof task.promise>;
  try {
    pdf = await task.promise;
  } catch {
    await task.destroy();
    throw new PdfToolError(`"${file.name}" tidak bisa dibaca. Kalau PDF-nya dikunci, buka dulu dengan Unlock PDF.`);
  }

  const digits = String(pdf.numPages).length;
  const images: { name: string; blob: Blob }[] = [];
  try {
    for (const index of pages) {
      const page = await pdf.getPage(index + 1);
      const base = page.getViewport({ scale: 1 });
      const scale = Math.min(IMAGE_SCALE[quality], Math.sqrt(MAX_CANVAS_PIXELS / (base.width * base.height)));
      const viewport = page.getViewport({ scale });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      // Pages are paper: JPEG has no transparency (empty areas would turn black), and a
      // transparent PNG would look wrong on a dark background.
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: context, viewport }).promise;
      images.push({ name: `${baseName}_hal-${String(index + 1).padStart(digits, "0")}.${format}`, blob: await canvasToBlob(canvas, format) });
      page.cleanup();
      onProgress?.(images.length);
    }
  } finally {
    canvas.width = 0;
    canvas.height = 0;
    await task.destroy();
  }

  if (images.length === 1) return { data: images[0].blob, extension: format };
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  // JPEG and PNG are already compressed; storing them is as small and much faster.
  images.forEach((image) => zip.file(image.name, image.blob, { compression: "STORE" }));
  return { data: await zip.generateAsync({ type: "blob" }), extension: "zip", message: `${images.length} halaman diubah menjadi ${label}.` };
}
