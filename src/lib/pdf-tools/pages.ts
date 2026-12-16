import { PdfToolError } from "./load";

// Parses "1,3,5" or "1-3,5" into sorted, de-duplicated 0-based page indices.
export function parsePageSelection(text: string, totalPages: number): number[] {
  const parts = text.split(",").map((part) => part.trim()).filter(Boolean);
  if (parts.length === 0) throw new PdfToolError("Tulis halaman yang dipakai, misalnya 1,3,5 atau 1-3");
  const outOfBounds = (label: string) => new PdfToolError(`"${label}" di luar PDF ini, yang hanya punya ${totalPages} halaman`);

  const pages = new Set<number>();
  for (const part of parts) {
    const match = /^(\d+)\s*(?:-\s*(\d+))?$/.exec(part);
    if (!match) throw new PdfToolError(`"${part}" bukan halaman atau rentang. Pakai angka seperti 1,3,5 atau 1-3`);
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : start;
    if (start > end) throw new PdfToolError(`Rentang "${part}" dimulai setelah akhirnya`);
    if (start < 1 || end > totalPages) throw outOfBounds(part);
    for (let page = start; page <= end; page++) pages.add(page - 1);
  }
  return [...pages].sort((a, b) => a - b);
}
