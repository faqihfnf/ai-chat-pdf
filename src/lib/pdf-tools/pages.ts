import { PdfToolError } from "./load";

// Parses "1,3,5" or "1-3,5" into sorted, de-duplicated 0-based page indices.
export function parsePageSelection(text: string, totalPages: number): number[] {
  const parts = text.split(",").map((part) => part.trim()).filter(Boolean);
  if (parts.length === 0) throw new PdfToolError("Enter the pages to use, like 1,3,5 or 1-3");
  const outOfBounds = (label: string) => new PdfToolError(`"${label}" is outside this PDF, which has ${totalPages} page${totalPages > 1 ? "s" : ""}`);

  const pages = new Set<number>();
  for (const part of parts) {
    const match = /^(\d+)\s*(?:-\s*(\d+))?$/.exec(part);
    if (!match) throw new PdfToolError(`"${part}" is not a page or range. Use numbers like 1,3,5 or 1-3`);
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : start;
    if (start > end) throw new PdfToolError(`Range "${part}" starts after it ends`);
    if (start < 1 || end > totalPages) throw outOfBounds(part);
    for (let page = start; page <= end; page++) pages.add(page - 1);
  }
  return [...pages].sort((a, b) => a - b);
}
