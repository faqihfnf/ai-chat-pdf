import type { ProcessedFile } from "@/lib/pdf-tools/types";
import { PdfToolError } from "./load";

export type JpgQuality = "medium" | "high";

/** Pages per run. Each page is a full-size image held in memory until the ZIP is built. */
export const MAX_JPG_PAGES = 100;
// PDF units are 1/72 inch, so scale 2 is 144 dpi and scale 3 is 216 dpi.
export const JPG_SCALE: Record<JpgQuality, number> = { medium: 2, high: 3 };
// Mobile Safari refuses canvases above about 16.7 million pixels; stay under it.
const MAX_CANVAS_PIXELS = 16_000_000;
const JPEG_QUALITY = 0.9;

function canvasToJpeg(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob returned null"))), "image/jpeg", JPEG_QUALITY));
}

// Renders the chosen pages (0-based) to JPEG with pdf.js. One page downloads as a JPG,
// several as a ZIP. onProgress reports pages finished so far.
export async function pdfToJpg(file: File, { pages, quality, baseName }: { pages: number[]; quality: JpgQuality; baseName: string }, onProgress?: (done: number) => void): Promise<ProcessedFile> {
  if (pages.length === 0) throw new PdfToolError("Pilih minimal 1 halaman.");
  if (pages.length > MAX_JPG_PAGES) throw new PdfToolError(`Maksimal ${MAX_JPG_PAGES} halaman sekali proses. Pilih rentang yang lebih kecil.`);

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
      const scale = Math.min(JPG_SCALE[quality], Math.sqrt(MAX_CANVAS_PIXELS / (base.width * base.height)));
      const viewport = page.getViewport({ scale });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      // JPEG has no transparency; without a white fill, empty areas turn black.
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: context, viewport }).promise;
      images.push({ name: `${baseName}_hal-${String(index + 1).padStart(digits, "0")}.jpg`, blob: await canvasToJpeg(canvas) });
      page.cleanup();
      onProgress?.(images.length);
    }
  } finally {
    canvas.width = 0;
    canvas.height = 0;
    await task.destroy();
  }

  if (images.length === 1) return { data: images[0].blob, extension: "jpg" };
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  // JPEGs are already compressed; storing them is as small and much faster.
  images.forEach((image) => zip.file(image.name, image.blob, { compression: "STORE" }));
  return { data: await zip.generateAsync({ type: "blob" }), extension: "zip", message: `${images.length} halaman diubah menjadi JPG.` };
}
