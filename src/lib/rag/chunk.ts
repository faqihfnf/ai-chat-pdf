// Splits parsed markdown pages into overlapping chunks for embedding.
// Chunks never cross a page boundary, so every chunk keeps an exact page number.

export type ParsedPage = { pageNumber: number; markdown: string };
export type TextChunk = { chunkIndex: number; pageNumber: number; content: string };

export type ChunkOptions = {
  /** Soft upper bound for a chunk, in characters (~4 chars per token). */
  maxChars?: number;
  /** Characters carried over from the end of the previous chunk on the same page. */
  overlapChars?: number;
  /** Chunks shorter than this (after trimming) are dropped as noise. */
  minChars?: number;
};

const DEFAULTS: Required<ChunkOptions> = { maxChars: 1500, overlapChars: 200, minChars: 20 };

const HEADING = /^#{1,6}\s+\S/;
const TABLE_ROW = /^\s*\|/;

// Groups lines into blocks: a heading, a whole table, or a paragraph.
function toBlocks(markdown: string) {
  const blocks: string[] = [];
  let current: string[] = [];
  let inTable = false;

  const flush = () => {
    const text = current.join("\n").trim();
    if (text) blocks.push(text);
    current = [];
  };

  for (const line of markdown.replace(/\r\n?/g, "\n").split("\n")) {
    const isTableRow = TABLE_ROW.test(line);
    if (HEADING.test(line)) {
      flush();
      blocks.push(line.trim());
      inTable = false;
    } else if (!line.trim()) {
      flush();
      inTable = false;
    } else {
      if (isTableRow !== inTable) flush();
      current.push(line);
      inTable = isTableRow;
    }
  }
  flush();
  return blocks;
}

// Breaks a block that alone exceeds maxChars: by lines for tables, by sentences otherwise,
// and finally by hard cuts for text with no usable boundaries.
function splitOversized(block: string, maxChars: number) {
  const units = TABLE_ROW.test(block) ? block.split("\n") : block.split(/(?<=[.!?。])\s+/);
  const pieces: string[] = [];
  let current = "";
  for (const unit of units) {
    if (unit.length > maxChars) {
      if (current) pieces.push(current);
      current = "";
      for (let i = 0; i < unit.length; i += maxChars) pieces.push(unit.slice(i, i + maxChars));
      continue;
    }
    const joined = current ? `${current}${TABLE_ROW.test(block) ? "\n" : " "}${unit}` : unit;
    if (joined.length > maxChars && current) {
      pieces.push(current);
      current = unit;
    } else {
      current = joined;
    }
  }
  if (current) pieces.push(current);
  return pieces;
}

// Last overlapChars of text, starting at a word boundary when possible.
function tail(text: string, overlapChars: number) {
  if (overlapChars <= 0 || text.length <= overlapChars) return overlapChars > 0 ? text : "";
  const slice = text.slice(-overlapChars);
  const space = slice.indexOf(" ");
  return space > 0 && space < slice.length / 2 ? slice.slice(space + 1) : slice;
}

export function chunkPages(pages: ParsedPage[], options: ChunkOptions = {}): TextChunk[] {
  const { maxChars, overlapChars, minChars } = { ...DEFAULTS, ...options };
  const chunks: TextChunk[] = [];
  let heading = "";

  for (const page of pages) {
    let body = "";
    // Whether body holds anything beyond the overlap carried from the previous chunk.
    let fresh = false;

    const emit = () => {
      const text = body.trim();
      if (fresh && text.length >= minChars) {
        // Repeat the section heading so a chunk from the middle of a section stays findable.
        const withHeading = heading && !text.startsWith(heading) ? `${heading}\n\n${text}` : text;
        chunks.push({ chunkIndex: chunks.length, pageNumber: page.pageNumber, content: withHeading });
      }
      body = fresh ? tail(text, overlapChars) : "";
      fresh = false;
    };

    for (const block of toBlocks(page.markdown)) {
      if (HEADING.test(block)) {
        emit();
        heading = block;
        body = block;
        continue;
      }
      // Leave room for the overlap and the repeated heading that a new chunk starts with.
      const pieceMax = Math.max(100, maxChars - overlapChars - 2 - (heading ? heading.length + 2 : 0));
      for (const piece of block.length > pieceMax ? splitOversized(block, pieceMax) : [block]) {
        const prefix = heading && !body.startsWith(heading) ? heading.length + 2 : 0;
        if (fresh && prefix + body.length + piece.length + 2 > maxChars) emit();
        body = body ? `${body}\n\n${piece}` : piece;
        fresh = true;
      }
    }
    emit();
  }
  return chunks;
}
