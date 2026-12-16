// The only module that uses the @cantoo/pdf-lib fork: upstream pdf-lib cannot read or
// write encrypted PDFs. Everything here runs in the browser, so passwords never leave it.
import { EncryptedPDFError, PDFDocument } from "@cantoo/pdf-lib";
import type { ProcessedFile } from "@/lib/pdf-tools/types";
import { PdfToolError } from "./load";

/**
 * none: not encrypted.
 * restricted: has an owner password only (print/copy limits); opens without a password.
 * password: needs a password to open.
 */
export type LockState = "none" | "restricted" | "password";

export const MIN_PASSWORD_LENGTH = 4;

const unreadable = (file: File) => new PdfToolError(`"${file.name}" tidak bisa dibaca. Pastikan file-nya PDF yang valid.`);

export async function inspectLock(file: File): Promise<{ state: LockState; pageCount: number }> {
  const bytes = await file.arrayBuffer();
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  } catch {
    throw unreadable(file);
  }
  const pageCount = doc.getPageCount();
  if (!doc.isEncrypted) return { state: "none", pageCount };
  try {
    // An empty user password opens files that only carry owner restrictions.
    await PDFDocument.load(bytes, { password: "" });
    return { state: "restricted", pageCount };
  } catch {
    return { state: "password", pageCount };
  }
}

export async function unlockPdf(file: File, password: string): Promise<ProcessedFile> {
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(await file.arrayBuffer(), { password });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/password incorrect|needs password/i.test(message)) throw new PdfToolError("Kata sandi salah. Periksa huruf besar dan kecilnya, lalu coba lagi.");
    if (/unknown|unsupported/i.test(message)) throw new PdfToolError("Jenis kunci di PDF ini belum didukung.");
    throw unreadable(file);
  }
  return { data: await doc.save(), extension: "pdf" };
}

export async function protectPdf(file: File, password: string): Promise<ProcessedFile> {
  if (password.length < MIN_PASSWORD_LENGTH) throw new PdfToolError(`Kata sandi minimal ${MIN_PASSWORD_LENGTH} karakter.`);
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(await file.arrayBuffer());
  } catch (error) {
    if (error instanceof EncryptedPDFError) throw new PdfToolError(`"${file.name}" sudah dikunci. Buka kuncinya dulu dengan Unlock PDF.`);
    throw unreadable(file);
  }
  // Same password for both roles: anyone who can open the file gets full access, so no
  // permission flags are promised that the reader would not enforce.
  doc.encrypt({ userPassword: password, ownerPassword: password });
  return { data: await doc.save(), extension: "pdf" };
}
