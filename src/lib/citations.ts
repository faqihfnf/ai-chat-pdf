import type { CitationSource } from "@/db/schema";

export type { CitationSource };
export type MessageMetadata = { sources?: CitationSource[] };

/** #hlm-4 (the chat's own document) or #dok-2-hlm-4. */
export const CITATION_HREF = /^#(?:dok-(\d+)-)?hlm-(\d+)$/;

/** The document and page a citation link points to; document 1 is the chat's own. */
export function readCitationHref(href: string | undefined) {
  const match = href ? CITATION_HREF.exec(href) : null;
  return match ? { document: match[1] ? Number(match[1]) : 1, page: Number(match[2]) } : null;
}

// Turns "[hlm. 4]" and "[dok. 2 hlm. 4]" (and the older "(p. 4)" style in saved answers) into
// markdown links the renderer shows as buttons that open that page. Links already in the text
// are left alone.
export function linkCitations(markdown: string) {
  return markdown
    .replace(/\[(?:dok|doc)\.?\s*(\d{1,2})\s*,?\s*(?:hlm|hal|p)\.?\s*(\d{1,4})\](?!\()/gi, (_, document, page) => `[dok. ${document} hlm. ${page}](#dok-${document}-hlm-${page})`)
    .replace(/\[(?:hlm|hal|p)\.?\s*(\d{1,4})\](?!\()/gi, (_, page) => `[hlm. ${page}](#hlm-${page})`)
    .replace(/\((?:hlm|hal|p)\.\s*(\d{1,4})\)/gi, (_, page) => `[hlm. ${page}](#hlm-${page})`);
}

/** The passages on one page of one document, for highlighting. */
export const passagesOnPage = (sources: CitationSource[] | undefined, page: number, document = 1) =>
  (sources ?? []).filter((source) => source.page === page && (source.document ?? 1) === document).map((source) => source.text);

/** Which file a cited document number refers to in this answer, from its own sources. */
export const documentIdOf = (sources: CitationSource[] | undefined, document: number) => (sources ?? []).find((source) => (source.document ?? 1) === document)?.documentId;

export type CitationMatch = { index: number; length: number; document: number; page: number };

// The same three citation styles linkCitations understands, in one pass so they never overlap.
const CITATION = /\[(?:dok|doc)\.?\s*(\d{1,2})\s*,?\s*(?:hlm|hal|p)\.?\s*(\d{1,4})\](?!\()|\[(?:hlm|hal|p)\.?\s*(\d{1,4})\](?!\()|\((?:hlm|hal|p)\.\s*(\d{1,4})\)/gi;

/** Every citation in an answer's raw text, in order, with where it sits. */
export function findCitations(text: string): CitationMatch[] {
  return [...text.matchAll(CITATION)].map((match) => ({
    index: match.index,
    length: match[0].length,
    document: match[1] ? Number(match[1]) : 1,
    page: Number(match[2] ?? match[3] ?? match[4]),
  }));
}
