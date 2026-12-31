import { bestSentences, citationPreview, claimAround, clipQuote } from "./cite-highlight";
import { documentIdOf, findCitations, passagesOnPage, type CitationSource } from "./citations";

type ExportMessage = { role: "user" | "assistant"; content: string; sources?: CitationSource[] | null };

export type SourceQuote = { text: string; matched: boolean };
/** A page an answer cites, with the source sentences its citations point to. */
export type CitedPage = { document: number; page: number; documentId?: string; quotes: SourceQuote[] };

/**
 * The source quote behind every citation in an answer, grouped by document and page in the order
 * they first appear. Each quote is a passage sentence closest to the answer sentence around the
 * citation, the same pick as the hover preview and the viewer highlight, listed once per page even
 * when several citations point to it. Citations whose page kept no passages are skipped.
 */
export function citationQuotes(answer: string, sources: CitationSource[] | null | undefined): CitedPage[] {
  if (!sources?.length) return [];
  const pages = new Map<string, CitedPage>();
  for (const { index, length, document, page } of findCitations(answer)) {
    const passages = passagesOnPage(sources, page, document);
    if (passages.length === 0) continue;
    // The claim is read within the citation's own line, like a paragraph or list item in the chat.
    const lineStart = answer.lastIndexOf("\n", index) + 1;
    const lineEnd = answer.indexOf("\n", index + length);
    const claim = claimAround(answer.slice(lineStart, index), answer.slice(index + length, lineEnd === -1 ? undefined : lineEnd));
    const best = claim ? bestSentences(passages, claim) : [];
    const opening = citationPreview(passages, undefined);
    const quotes = best.length > 0 ? best.map((sentence) => ({ text: clipQuote(sentence), matched: true })) : opening ? [opening] : [];
    const key = `${document}:${page}`;
    const entry = pages.get(key) ?? { document, page, documentId: documentIdOf(sources, document), quotes: [] };
    pages.set(key, entry);
    for (const quote of quotes) if (!entry.quotes.some((existing) => existing.text === quote.text)) entry.quotes.push(quote);
  }
  // The opening of a passage is only a fallback: drop it when another citation found the sentence.
  return [...pages.values()].map((entry) => (entry.quotes.some((quote) => quote.matched) ? { ...entry, quotes: entry.quotes.filter((quote) => quote.matched) } : entry));
}

/** Names of the documents an answer can cite, by id, for labelling "dok. N" in exports. */
export type DocumentNames = Record<string, string>;

/** "hlm. 4", or "dok. 2, hlm. 7 (Laporan.pdf)" when the answer cites more than the chat's own document. */
export function citedPageLabel(entry: CitedPage, documentNames: DocumentNames = {}) {
  if (entry.document === 1) return `hlm. ${entry.page}`;
  const name = entry.documentId ? documentNames[entry.documentId] : undefined;
  return `dok. ${entry.document}, hlm. ${entry.page}${name ? ` (${name})` : ""}`;
}

/** Shown after a quote that is only the start of the cited passage, since no sentence matched. */
export const OPENING_NOTE = "awal potongan sumber";

function sourcesMarkdown(pages: CitedPage[], documentNames: DocumentNames) {
  const items = pages.flatMap((entry) =>
    entry.quotes.map((quote) => `- ${citedPageLabel(entry, documentNames)}: \u201c${quote.text}\u201d${quote.matched ? "" : ` _(${OPENING_NOTE})_`}`)
  );
  return items.length ? `\n\n**Sumber**\n\n${items.join("\n")}` : "";
}

type ExportOptions = { exportedAt?: Date; documentNames?: DocumentNames };

// A conversation as a Markdown file. Questions are quoted so they stand apart from the
// answers; answers keep their own formatting and [hlm. N] citations, followed by the source
// sentence each citation points to.
export function conversationToMarkdown(fileName: string, messages: ExportMessage[], { exportedAt = new Date(), documentNames = {} }: ExportOptions = {}) {
  const when = exportedAt.toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" });
  const turns = messages
    .filter((message) => message.content.trim())
    .map((message) =>
      message.role === "user"
        ? `## Pertanyaan\n\n${message.content
            .trim()
            .split("\n")
            .map((line) => `> ${line}`)
            .join("\n")}`
        : `## Jawaban\n\n${message.content.trim()}${sourcesMarkdown(citationQuotes(message.content, message.sources), documentNames)}`
    );
  const intro = `Diunduh dari Pedeef, ${when}. Tanda [hlm. N] menunjuk halaman di dokumen aslinya, dan bagian Sumber setelah setiap jawaban mengutip kalimat yang dirujuk.`;
  return [`# Percakapan tentang ${fileName}`, intro, ...turns].join("\n\n") + "\n";
}
