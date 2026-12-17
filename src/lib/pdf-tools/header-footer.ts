import { StandardFonts } from "pdf-lib";
import type { ProcessedFile } from "@/lib/pdf-tools/types";
import { loadPdf, PdfToolError } from "./load";
import { drawTextAt, EDGE_MARGIN, visualPageSizes, type TextPosition } from "./page-text";

export type TextAlign = "left" | "center" | "right";
export type HeaderFooterOptions = { header: string; footer: string; headerAlign: TextAlign; footerAlign: TextAlign; fontSize: number; skipFirst: boolean };

export const MAX_HEADER_CHARS = 120;

// The standard Helvetica in every PDF reader only covers WinAnsi: Latin-1 plus these.
const WIN_ANSI_EXTRA = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";

/** The first character Helvetica cannot draw, if any (Arabic, CJK, emoji). */
export function unsupportedChar(text: string) {
  for (const char of text) {
    const code = char.codePointAt(0)!;
    if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || WIN_ANSI_EXTRA.includes(char)) continue;
    return char;
  }
  return undefined;
}

/** Replaces {hal} with the page number and {total} with the page count. */
export function fillTokens(text: string, page: number, total: number) {
  return text.replace(/\{hal\}/gi, String(page)).replace(/\{total\}/gi, String(total));
}

const clean = (text: string) => text.replace(/\s+/g, " ").trim();

export async function addHeaderFooter(file: File, options: HeaderFooterOptions): Promise<ProcessedFile> {
  const header = clean(options.header);
  const footer = clean(options.footer);
  if (!header && !footer) throw new PdfToolError("Isi teks header atau footer dulu.");
  for (const [label, text] of [["header", header], ["footer", footer]] as const) {
    if (text.length > MAX_HEADER_CHARS) throw new PdfToolError(`Teks ${label} maksimal ${MAX_HEADER_CHARS} karakter.`);
    const char = unsupportedChar(text);
    if (char) throw new PdfToolError(`Huruf "${char}" di ${label} belum didukung. Pakai huruf Latin saja.`);
  }

  const doc = await loadPdf(file);
  const pages = doc.getPages();
  if (options.skipFirst && pages.length < 2) throw new PdfToolError("PDF ini hanya 1 halaman, jadi tidak ada yang diberi header atau footer kalau halaman pertama dilewati.");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const sizes = visualPageSizes(pages);
  const parts = [
    { label: "header", text: header, position: `top-${options.headerAlign}` as TextPosition },
    { label: "footer", text: footer, position: `bottom-${options.footerAlign}` as TextPosition },
  ].filter((part) => part.text);

  let marked = 0;
  pages.forEach((page, index) => {
    if (options.skipFirst && index === 0) return;
    for (const part of parts) {
      const text = fillTokens(part.text, index + 1, pages.length);
      if (font.widthOfTextAtSize(text, options.fontSize) > sizes[index].width - 2 * EDGE_MARGIN) {
        throw new PdfToolError(`Teks ${part.label} terlalu panjang untuk halaman ${index + 1}. Persingkat teksnya atau pilih ukuran yang lebih kecil.`);
      }
      drawTextAt(page, part.position, text, options.fontSize, font);
    }
    marked++;
  });

  return { data: await doc.save(), extension: "pdf", message: `${marked} dari ${pages.length} halaman diberi ${parts.map((part) => part.label).join(" dan ")}.` };
}
