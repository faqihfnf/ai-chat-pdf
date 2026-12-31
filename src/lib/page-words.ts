// Reads LlamaParse's grounded-items file (output_options.granular_bboxes) into the word boxes
// stored per page. Pure, so it can be checked against saved files.
import type { PageWord } from "@/db/schema/page-words";

export type { PageWord };

type Box = { x: number; y: number; w: number; h: number };
type GroundedWord = { span?: [number, number]; bbox?: Box };
type GroundedLine = { words?: GroundedWord[] | null };
type GroundedItem = {
  md?: string;
  caption?: string;
  /** A table's cells as text; its cell spans point into these. */
  rows?: string[][];
  grounding?: { source?: "md" | "caption"; lines?: GroundedLine[] | null; rows?: ({ lines?: GroundedLine[] | null } | null)[][] | null } | null;
};
type GroundedPage = { page_number?: number; page_width?: number; page_height?: number; success?: boolean; items?: GroundedItem[] };

// Markdown around a word ("**Judul", "|Harga|") is not part of what the page shows.
const EDGE_MARKUP = /^[*_`#|>~\s]+|[*_`#|~\s]+$/g;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function wordsOf(lines: GroundedLine[] | null | undefined, source: string, width: number, height: number, out: PageWord[]) {
  if (!lines) return;
  const bytes = encoder.encode(source); // spans are UTF-8 byte offsets
  const scale = (value: number, size: number) => Math.min(1000, Math.max(0, Math.round((value / size) * 1000)));
  for (const line of lines) {
    for (const { span, bbox } of line.words ?? []) {
      if (!span || !bbox) continue;
      const text = decoder.decode(bytes.subarray(span[0], span[1])).replace(EDGE_MARKUP, "");
      if (!/[\p{L}\p{N}]/u.test(text)) continue;
      out.push([text, scale(bbox.x, width), scale(bbox.y, height), scale(bbox.w, width), scale(bbox.h, height)]);
    }
  }
}

/** The words of one page of the grounded file, in reading order: text, headings and table cells. */
export function readGroundedPage(page: GroundedPage): { pageNumber: number; words: PageWord[] } | null {
  const { page_number: pageNumber, page_width: width, page_height: height } = page;
  if (!page.success || !pageNumber || !width || !height) return null;
  const words: PageWord[] = [];
  for (const item of page.items ?? []) {
    const grounding = item.grounding;
    if (!grounding) continue;
    if (grounding.rows) {
      grounding.rows.forEach((row, r) => row.forEach((cell, c) => wordsOf(cell?.lines, item.rows?.[r]?.[c] ?? "", width, height, words)));
    } else {
      wordsOf(grounding.lines, (grounding.source === "caption" ? item.caption : item.md) ?? "", width, height, words);
    }
  }
  return words.length > 0 ? { pageNumber, words } : null;
}

/** Every page of a grounded-items JSONL file that has words. Lines that do not parse are skipped. */
export function readGroundedFile(jsonl: string) {
  return jsonl
    .split("\n")
    .filter((line) => line.trim())
    .flatMap((line) => {
      try {
        const page = readGroundedPage(JSON.parse(line) as GroundedPage);
        return page ? [page] : [];
      } catch {
        return [];
      }
    });
}
