import { PDFDocument, type LoadOptions } from "pdf-lib";

/** Error whose message is safe to show the user as is. */
export class PdfToolError extends Error {}

// Loads a PDF in the browser, turning pdf-lib's parser errors into a readable message.
export async function loadPdf(file: File, options?: LoadOptions) {
  try {
    return await PDFDocument.load(await file.arrayBuffer(), options);
  } catch (error) {
    const encrypted = error instanceof Error && /encrypt/i.test(error.message);
    throw new PdfToolError(
      encrypted ? `"${file.name}" dilindungi kata sandi. Hapus kata sandinya lalu coba lagi.` : `"${file.name}" tidak bisa dibaca. Pastikan file-nya PDF yang valid.`,
    );
  }
}
