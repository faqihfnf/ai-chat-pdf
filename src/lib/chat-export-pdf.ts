// A conversation as a PDF, built in the browser with pdf-lib. Loaded only when someone exports,
// since pdf-lib, fontkit and the Markdown parser are too heavy for the chat bundle.
import fontkit from "@pdf-lib/fontkit";
import type { List, PhrasingContent, RootContent, Table } from "mdast";
import { PDFDocument, rgb, type PDFFont, type PDFPage, type RGB } from "pdf-lib";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { citationQuotes, citedPageLabel, OPENING_NOTE, type DocumentNames } from "./chat-export";
import { findCitations, readCitationHref, type CitationSource } from "./citations";

type ExportMessage = { role: "user" | "assistant"; content: string; sources?: CitationSource[] | null };
export type PdfAssets = { regular: ArrayBuffer; bold: ArrayBuffer; logo?: ArrayBuffer };

/** The fonts and logo the PDF embeds, fetched from /public. */
export async function loadPdfAssets(): Promise<PdfAssets> {
  const get = async (path: string) => {
    const res = await fetch(path);
    if (!res.ok) throw new Error(`${path} gagal dimuat (${res.status}).`);
    return res.arrayBuffer();
  };
  const [regular, bold, logo] = await Promise.all([get("/fonts/PlusJakartaSans-Regular.ttf"), get("/fonts/PlusJakartaSans-Bold.ttf"), get("/logo.png").catch(() => undefined)]);
  return { regular, bold, logo };
}

const PAGE = { width: 595.28, height: 841.89 }; // A4 in points
const MARGIN = { x: 56, top: 56, bottom: 64 };
const WIDTH = PAGE.width - MARGIN.x * 2;
const BODY = 10.5;

const hex = (value: string) => rgb(parseInt(value.slice(1, 3), 16) / 255, parseInt(value.slice(3, 5), 16) / 255, parseInt(value.slice(5, 7), 16) / 255);
// The app's light theme (globals.css): ink for text, brand-ink for labels and citation chips.
const COLOR = {
  ink: hex("#18181b"),
  ink2: hex("#57534e"),
  ink3: hex("#78716c"),
  line: hex("#e7e4df"),
  subtle: hex("#f4f2ee"),
  brandInk: hex("#c2410c"),
  brandSoft: hex("#fff7ed"),
};

type Fonts = { regular: PDFFont; bold: PDFFont; has: (codePoint: number) => boolean };
/** chip: a citation chip; keep: text that only breaks where it reaches the edge (code). */
type Style = { bold?: boolean; color?: RGB; chip?: boolean; keep?: boolean };
type Run = { text: string; style?: Style } | { lineBreak: true };
type Piece = { text: string; style: Style; width: number };
type Line = Piece[];

const CHIP_PAD = 2.5;
// Stand-ins for task-list boxes, which Plus Jakarta Sans does not draw.
const FALLBACK: Record<string, string> = { "☐": "[ ]", "☑": "[x]" };

function cleanText(text: string, fonts: Fonts) {
  return text
    .replace(/[\u200b-\u200d\u2060\ufeff]/g, "")
    .replace(/\t/g, "    ")
    .replace(/[\s\S]/gu, (char) => {
      if (char === "\n" || fonts.has(char.codePointAt(0)!)) return char;
      if (FALLBACK[char]) return FALLBACK[char];
      // Emoji have no place in a printed answer; other scripts keep the font's missing-glyph box.
      return /\p{Extended_Pictographic}|[\u2713\u2717\uFE0F]/u.test(char) ? "" : char;
    });
}

const fontOf = (style: Style, fonts: Fonts) => (style.bold ? fonts.bold : fonts.regular);
const measure = (text: string, style: Style, size: number, fonts: Fonts) => fontOf(style, fonts).widthOfTextAtSize(text, size) + (style.chip ? CHIP_PAD * 2 : 0);

/** Breaks styled text into lines no wider than maxWidth, at spaces, or inside a word that cannot fit. */
function layout(runs: Run[], size: number, maxWidth: number, fonts: Fonts): Line[] {
  type Atom = { kind: "space" } | { kind: "break" } | { kind: "piece"; piece: Piece };
  const atoms: Atom[] = [];
  for (const run of runs) {
    if ("lineBreak" in run) {
      atoms.push({ kind: "break" });
      continue;
    }
    const style = run.style ?? {};
    const text = cleanText(run.text, fonts);
    // Chips and code are one piece each; other text breaks at whitespace.
    const whole = style.chip || style.keep;
    const parts = whole ? [text] : text.split(/(\s+)/);
    for (const part of parts) {
      if (!part) continue;
      if (!whole && /^\s+$/.test(part)) atoms.push({ kind: "space" });
      else atoms.push({ kind: "piece", piece: { text: part, style, width: measure(part, style, size, fonts) } });
    }
  }

  // Pieces with no space between them ("kata", ",") wrap together as one word.
  const words: (Piece[] | "space" | "break")[] = [];
  for (const atom of atoms) {
    const last = words[words.length - 1];
    if (atom.kind === "piece") {
      if (Array.isArray(last)) last.push(atom.piece);
      else words.push([atom.piece]);
    } else if (atom.kind === "break") words.push("break");
    else if (last !== "space") words.push("space");
  }

  const space = fonts.regular.widthOfTextAtSize(" ", size);
  const lines: Line[] = [];
  let line: Line = [];
  let width = 0;
  let pendingSpace = false;
  const flush = () => {
    lines.push(line);
    line = [];
    width = 0;
    pendingSpace = false;
  };
  for (const word of words) {
    if (word === "break") {
      flush();
      continue;
    }
    if (word === "space") {
      pendingSpace = line.length > 0;
      continue;
    }
    const wordWidth = word.reduce((sum, piece) => sum + piece.width, 0);
    const gap = pendingSpace ? space : 0;
    if (line.length > 0 && width + gap + wordWidth > maxWidth) flush();
    else if (pendingSpace) {
      line.push({ text: " ", style: {}, width: space });
      width += space;
    }
    pendingSpace = false;
    if (wordWidth <= maxWidth) {
      line.push(...word);
      width += wordWidth;
      continue;
    }
    // A word longer than the line (a long URL): cut it wherever it reaches the edge.
    for (const piece of word) {
      let chunk = "";
      for (const char of piece.text) {
        const next = measure(chunk + char, piece.style, size, fonts);
        if (width + next > maxWidth && (chunk || line.length > 0)) {
          if (chunk) line.push({ text: chunk, style: piece.style, width: measure(chunk, piece.style, size, fonts) });
          flush();
          chunk = char;
        } else chunk += char;
      }
      if (chunk) {
        const chunkWidth = measure(chunk, piece.style, size, fonts);
        line.push({ text: chunk, style: piece.style, width: chunkWidth });
        width += chunkWidth;
      }
    }
  }
  if (line.length > 0 || lines.length === 0) flush();
  return lines;
}

function truncate(text: string, size: number, font: PDFFont, maxWidth: number) {
  if (font.widthOfTextAtSize(text, size) <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && font.widthOfTextAtSize(`${cut}…`, size) > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

type TextOptions = {
  size?: number;
  indent?: number;
  lineHeight?: number;
  color?: RGB;
  bold?: boolean;
  /** x offsets (from the margin) of blockquote rules drawn beside every line. */
  rules?: number[];
  background?: RGB;
  /** A list marker drawn left of the first line. */
  marker?: string;
  /** Keep this much room below the first line, so a label is not left alone at the bottom of a page. */
  keepWithNext?: number;
};

class Writer {
  page!: PDFPage;
  y = 0;
  pages: PDFPage[] = [];

  constructor(
    private readonly doc: PDFDocument,
    readonly fonts: Fonts
  ) {
    this.addPage();
  }

  addPage() {
    this.page = this.doc.addPage([PAGE.width, PAGE.height]);
    this.pages.push(this.page);
    this.y = PAGE.height - MARGIN.top;
  }

  get atTop() {
    return this.y >= PAGE.height - MARGIN.top;
  }

  ensure(height: number) {
    if (this.y - height < MARGIN.bottom) this.addPage();
  }

  /** Vertical space, skipped at the top of a page. */
  gap(height: number) {
    if (!this.atTop) this.y -= height;
  }

  rule(color = COLOR.line, indent = 0) {
    this.page.drawLine({ start: { x: MARGIN.x + indent, y: this.y }, end: { x: MARGIN.x + WIDTH, y: this.y }, thickness: 0.75, color });
  }

  text(runs: Run[], options: TextOptions = {}) {
    const { size = BODY, indent = 0, lineHeight = 1.5, color = COLOR.ink, rules = [], background, marker, keepWithNext = 0 } = options;
    const base: Style = options.bold ? { bold: true } : {};
    const styled = runs.map((run) => ("lineBreak" in run ? run : { text: run.text, style: { ...base, ...run.style } }));
    const lines = layout(styled, size, WIDTH - indent, this.fonts);
    const height = size * lineHeight;
    lines.forEach((line, index) => {
      this.ensure(height + (index === 0 ? keepWithNext : 0));
      const top = this.y;
      const baseline = top - height / 2 - size * 0.35;
      if (background) this.page.drawRectangle({ x: MARGIN.x + indent - 6, y: top - height, width: WIDTH - indent + 12, height, color: background });
      for (const x of rules) this.page.drawLine({ start: { x: MARGIN.x + x, y: top }, end: { x: MARGIN.x + x, y: top - height }, thickness: 2, color: COLOR.line });
      if (marker && index === 0) {
        const markerWidth = this.fonts.regular.widthOfTextAtSize(marker, size);
        this.page.drawText(marker, { x: MARGIN.x + indent - 6 - markerWidth, y: baseline, size, font: this.fonts.regular, color: COLOR.ink2 });
      }
      let x = MARGIN.x + indent;
      for (const piece of line) {
        const font = fontOf(piece.style, this.fonts);
        if (piece.style.chip) {
          this.page.drawRectangle({ x, y: baseline - size * 0.3, width: piece.width, height: size * 1.3, color: COLOR.brandSoft });
          this.page.drawText(piece.text, { x: x + CHIP_PAD, y: baseline, size, font, color: piece.style.color ?? COLOR.brandInk });
        } else if (piece.text.trim()) {
          this.page.drawText(piece.text, { x, y: baseline, size, font, color: piece.style.color ?? color });
        }
        x += piece.width;
      }
      this.y -= height;
    });
  }
}

/** Inline Markdown as styled runs. [hlm. N] citations become chips like the ones in the chat. */
function inlineRuns(nodes: PhrasingContent[], style: Style = {}): Run[] {
  const runs: Run[] = [];
  for (const node of nodes) {
    switch (node.type) {
      case "text": {
        let last = 0;
        for (const citation of findCitations(node.value)) {
          if (citation.index > last) runs.push({ text: node.value.slice(last, citation.index), style });
          runs.push({ text: citation.document === 1 ? `hlm. ${citation.page}` : `dok. ${citation.document} hlm. ${citation.page}`, style: { ...style, chip: true, bold: true } });
          last = citation.index + citation.length;
        }
        if (last < node.value.length) runs.push({ text: node.value.slice(last), style });
        break;
      }
      case "strong":
        runs.push(...inlineRuns(node.children, { ...style, bold: true }));
        break;
      case "emphasis":
      case "delete":
        runs.push(...inlineRuns(node.children, style));
        break;
      case "inlineCode":
      case "html":
        runs.push({ text: node.value, style });
        break;
      case "link": {
        const cited = readCitationHref(node.url);
        if (cited) {
          runs.push({ text: cited.document === 1 ? `hlm. ${cited.page}` : `dok. ${cited.document} hlm. ${cited.page}`, style: { ...style, chip: true, bold: true } });
          break;
        }
        const children = inlineRuns(node.children, style);
        runs.push(...children);
        const label = children.map((run) => ("text" in run ? run.text : "")).join("");
        // A citation link written as markdown, or a link whose text is already its address, needs no address after it.
        if (/^https?:/.test(node.url) && label !== node.url) runs.push({ text: ` (${node.url})`, style: { ...style, color: COLOR.ink3 } });
        break;
      }
      case "break":
        runs.push({ lineBreak: true });
        break;
      case "image":
        if (node.alt) runs.push({ text: `[${node.alt}]`, style });
        break;
      case "footnoteReference":
        runs.push({ text: `[${node.label ?? node.identifier}]`, style });
        break;
      default:
        break;
    }
  }
  return runs;
}

type BlockContext = { indent: number; rules: number[]; size: number; color: RGB; tight?: boolean; marker?: { text: string | null } };

function takeMarker(context: BlockContext) {
  const text = context.marker?.text ?? undefined;
  if (context.marker) context.marker.text = null;
  return text;
}

function renderList(writer: Writer, list: List, context: BlockContext) {
  const markers = list.children.map((item, index) => (item.checked != null ? (item.checked ? "[x]" : "[ ]") : list.ordered ? `${(list.start ?? 1) + index}.` : "•"));
  // Every item's text starts at the same x, far enough in for the widest marker ("10.", "[x]").
  const indent = context.indent + Math.max(14, ...markers.map((text) => writer.fonts.regular.widthOfTextAtSize(text, context.size) + 9));
  list.children.forEach((item, index) => {
    const marker: { text: string | null } = { text: markers[index] };
    const itemContext: BlockContext = { ...context, indent, tight: true, marker };
    if (index > 0) writer.gap(context.size * 0.25);
    // An item that opens with a nested list or a table gets its marker on a line of its own.
    if (!["paragraph", "heading", "code", "html"].includes(item.children[0]?.type ?? "")) {
      writer.text([{ text: "" }], { size: context.size, indent, marker: marker.text ?? undefined, rules: context.rules });
      marker.text = null;
    }
    renderBlocks(writer, item.children, itemContext);
  });
}

function renderTable(writer: Writer, table: Table, context: BlockContext) {
  const size = context.size - 1;
  const pad = 5;
  const rows = table.children.map((row) => row.children.map((cell) => inlineRuns(cell.children)));
  const columns = Math.max(...rows.map((row) => row.length));
  const available = WIDTH - context.indent;
  const fonts = writer.fonts;
  // Per column, the widest cell on one line (max) and its widest unbreakable word or chip (min).
  const max = Array<number>(columns).fill(24);
  const min = Array<number>(columns).fill(24);
  rows.forEach((row, rowIndex) =>
    row.forEach((runs, column) => {
      let line = 0;
      for (const run of runs) {
        if (!("text" in run)) continue;
        const style = { ...run.style, bold: rowIndex === 0 || run.style?.bold };
        const text = cleanText(run.text, fonts);
        line += measure(text, style, size, fonts);
        for (const word of style.chip ? [text] : text.split(/\s+/)) min[column] = Math.max(min[column], measure(word, style, size, fonts) + pad * 2);
      }
      max[column] = Math.max(max[column], line + pad * 2);
    })
  );
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
  // Like a browser's automatic table layout: full width when it fits, otherwise every column keeps
  // its longest word and the room left goes to the columns with the most text.
  let widths = max;
  if (sum(max) > available) {
    const room = available - sum(min);
    widths = room >= 0 ? min.map((width, column) => width + (room * (max[column] - min[column])) / (sum(max) - sum(min))) : min.map((width) => (width / sum(min)) * available);
  }
  const tableWidth = widths.reduce((sum, width) => sum + width, 0);
  const left = MARGIN.x + context.indent;
  const lineHeight = size * 1.45;
  const border = (y: number) => writer.page.drawLine({ start: { x: left, y }, end: { x: left + tableWidth, y }, thickness: 0.75, color: COLOR.line });

  rows.forEach((cells, rowIndex) => {
    const header = rowIndex === 0;
    const cellLines = widths.map((width, column) => layout((cells[column] ?? []).map((run) => ("text" in run && header ? { ...run, style: { ...run.style, bold: true } } : run)), size, width - pad * 2, fonts));
    const count = Math.max(1, ...cellLines.map((lines) => lines.length));
    writer.ensure(lineHeight + pad * 2);
    if (header) writer.page.drawRectangle({ x: left, y: writer.y - count * lineHeight - pad * 2, width: tableWidth, height: count * lineHeight + pad * 2, color: COLOR.subtle });
    border(writer.y);
    writer.y -= pad;
    for (let lineIndex = 0; lineIndex < count; lineIndex++) {
      if (writer.y - lineHeight < MARGIN.bottom) {
        writer.addPage();
        border(writer.y);
      }
      const baseline = writer.y - lineHeight / 2 - size * 0.35;
      let x = left;
      cellLines.forEach((lines, column) => {
        let pieceX = x + pad;
        for (const piece of lines[lineIndex] ?? []) {
          const font = fontOf(piece.style, fonts);
          if (piece.style.chip) {
            writer.page.drawRectangle({ x: pieceX, y: baseline - size * 0.3, width: piece.width, height: size * 1.3, color: COLOR.brandSoft });
            writer.page.drawText(piece.text, { x: pieceX + CHIP_PAD, y: baseline, size, font, color: COLOR.brandInk });
          } else if (piece.text.trim()) writer.page.drawText(piece.text, { x: pieceX, y: baseline, size, font, color: piece.style.color ?? context.color });
          pieceX += piece.width;
        }
        x += widths[column];
      });
      writer.y -= lineHeight;
    }
    writer.y -= pad;
  });
  border(writer.y);
}

function renderBlocks(writer: Writer, nodes: RootContent[], context: BlockContext) {
  const after = context.size * (context.tight ? 0.3 : 0.75);
  nodes.forEach((node, index) => {
    const first = index === 0;
    switch (node.type) {
      case "paragraph":
        writer.text(inlineRuns(node.children), { size: context.size, indent: context.indent, color: context.color, rules: context.rules, marker: takeMarker(context) });
        break;
      case "heading": {
        const size = [0, 14, 13, 12][node.depth] ?? 11;
        if (!first) writer.gap(size * 0.5);
        writer.text(inlineRuns(node.children), { size, indent: context.indent, color: COLOR.ink, bold: true, lineHeight: 1.35, rules: context.rules, marker: takeMarker(context), keepWithNext: context.size * 1.5 });
        break;
      }
      case "list":
        renderList(writer, node, context);
        break;
      case "blockquote":
        renderBlocks(writer, node.children, { ...context, indent: context.indent + 12, rules: [...context.rules, context.indent + 3], color: COLOR.ink2 });
        break;
      case "code":
        node.value.split("\n").forEach((line, lineIndex) =>
          writer.text([{ text: line || " ", style: { keep: true } }], {
            size: context.size - 1.5,
            indent: context.indent + 6,
            lineHeight: 1.45,
            color: COLOR.ink2,
            background: COLOR.subtle,
            rules: context.rules,
            marker: lineIndex === 0 ? takeMarker(context) : undefined,
          })
        );
        break;
      case "table":
        renderTable(writer, node, context);
        break;
      case "thematicBreak":
        writer.ensure(context.size);
        writer.y -= context.size * 0.5;
        writer.rule(COLOR.line, context.indent);
        writer.y -= context.size * 0.5;
        break;
      case "html":
        writer.text([{ text: node.value }], { size: context.size, indent: context.indent, color: context.color, rules: context.rules, marker: takeMarker(context) });
        break;
      default:
        return;
    }
    if (index < nodes.length - 1) writer.gap(after);
  });
}

const parser = unified().use(remarkParse).use(remarkGfm);

type PdfOptions = { assets: PdfAssets; exportedAt?: Date; documentNames?: DocumentNames };

/** The conversation as PDF bytes: each answer with its formatting, citation chips, and the source sentence of every citation. */
export async function conversationToPdf(fileName: string, messages: ExportMessage[], { assets, exportedAt = new Date(), documentNames = {} }: PdfOptions) {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const glyphs = fontkit.create(new Uint8Array(assets.regular));
  const fonts: Fonts = {
    regular: await doc.embedFont(assets.regular, { subset: true }),
    bold: await doc.embedFont(assets.bold, { subset: true }),
    has: (codePoint) => glyphs.hasGlyphForCodePoint(codePoint),
  };
  const title = `Percakapan tentang ${fileName}`;
  const when = exportedAt.toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" });
  const turns = messages.filter((message) => message.content.trim());
  const questions = turns.filter((message) => message.role === "user").length;

  doc.setTitle(cleanText(title, fonts), { showInWindowTitleBar: true });
  doc.setSubject("Percakapan dengan dokumen PDF di Pedeef");
  doc.setCreator("Pedeef (pedeef.my.id)");
  doc.setProducer("Pedeef");
  doc.setLanguage("id-ID");
  doc.setCreationDate(exportedAt);
  doc.setModificationDate(exportedAt);

  const writer = new Writer(doc, fonts);

  // Brand line, title, and how to read the citations.
  const logo = assets.logo ? await doc.embedPng(assets.logo).catch(() => null) : null;
  const brandSize = 11;
  if (logo) writer.page.drawImage(logo, { x: MARGIN.x, y: writer.y - 16, width: 16, height: 16 });
  writer.page.drawText("Pedeef", { x: MARGIN.x + (logo ? 22 : 0), y: writer.y - 12, size: brandSize, font: fonts.bold, color: COLOR.ink });
  writer.y -= 40;
  writer.text([{ text: title }], { size: 19, bold: true, lineHeight: 1.3 });
  writer.gap(4);
  writer.text([{ text: `Diunduh ${when} \u00b7 ${questions} pertanyaan` }], { size: 9.5, color: COLOR.ink3 });
  writer.gap(6);
  writer.text(
    [
      { text: "Chip " },
      { text: "hlm. N", style: { chip: true, bold: true } },
      { text: " di jawaban menunjuk halaman di dokumen aslinya. Bagian Sumber setelah setiap jawaban mengutip kalimat dari dokumen yang dipakai untuk menjawab." },
    ],
    { size: 9.5, color: COLOR.ink2 }
  );
  writer.gap(14);
  writer.rule();
  writer.y -= 20;

  const label = (text: string) => writer.text([{ text }], { size: 9, bold: true, color: COLOR.brandInk, lineHeight: 1.6, keepWithNext: BODY * 1.5 });

  turns.forEach((message, index) => {
    if (message.role === "user") {
      if (index > 0) {
        writer.gap(10);
        writer.ensure(80);
        if (!writer.atTop) {
          writer.rule();
          writer.y -= 20;
        }
      }
      label("Pertanyaan");
      writer.text(
        message.content
          .trim()
          .split("\n")
          .flatMap((line, lineIndex): Run[] => (lineIndex === 0 ? [{ text: line }] : [{ lineBreak: true }, { text: line }])),
        { size: 11.5, bold: true, lineHeight: 1.45 }
      );
      writer.gap(12);
      return;
    }

    label("Jawaban");
    const tree = parser.parse(message.content);
    renderBlocks(writer, tree.children, { indent: 0, rules: [], size: BODY, color: COLOR.ink });

    const cited = citationQuotes(message.content, message.sources);
    if (cited.length === 0) return;
    writer.gap(12);
    writer.text([{ text: "Sumber" }], { size: 9, bold: true, color: COLOR.ink2, lineHeight: 1.6, keepWithNext: 20 });
    for (const entry of cited) {
      for (const quote of entry.quotes) {
        writer.text(
          [
            { text: citedPageLabel(entry, documentNames), style: { bold: true, color: COLOR.brandInk } },
            { text: `  \u201c${quote.text}\u201d` },
            ...(quote.matched ? [] : [{ text: ` (${OPENING_NOTE})`, style: { color: COLOR.ink3 } }]),
          ],
          { size: 9.5, color: COLOR.ink2, lineHeight: 1.5 }
        );
        writer.gap(3);
      }
    }
  });

  // Footer on every page: what the file is, and where the reader is in it.
  const footerSize = 8.5;
  writer.pages.forEach((page, index) => {
    const pageLabel = `Halaman ${index + 1} dari ${writer.pages.length}`;
    const pageLabelWidth = fonts.regular.widthOfTextAtSize(pageLabel, footerSize);
    const source = truncate(cleanText(`Pedeef \u00b7 ${fileName}`, fonts), footerSize, fonts.regular, WIDTH - pageLabelWidth - 24);
    page.drawText(source, { x: MARGIN.x, y: 34, size: footerSize, font: fonts.regular, color: COLOR.ink3 });
    page.drawText(pageLabel, { x: MARGIN.x + WIDTH - pageLabelWidth, y: 34, size: footerSize, font: fonts.regular, color: COLOR.ink3 });
  });

  return doc.save();
}
