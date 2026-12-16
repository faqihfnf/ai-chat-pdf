import type { CitationSource } from "@/db/schema";

export type { CitationSource };
export type MessageMetadata = { sources?: CitationSource[] };

export const CITATION_HREF = /^#hlm-(\d+)$/;

// Turns "[hlm. 4]" (and the older "(p. 4)" style in saved answers) into a markdown link the
// renderer shows as a button that opens that page. Links already in the text are left alone.
export function linkCitations(markdown: string) {
  return markdown
    .replace(/\[(?:hlm|hal|p)\.?\s*(\d{1,4})\](?!\()/gi, (_, page) => `[hlm. ${page}](#hlm-${page})`)
    .replace(/\((?:hlm|hal|p)\.\s*(\d{1,4})\)/gi, (_, page) => `[hlm. ${page}](#hlm-${page})`);
}

/** The passages on one page, for highlighting. */
export const passagesOnPage = (sources: CitationSource[] | undefined, page: number) => (sources ?? []).filter((source) => source.page === page).map((source) => source.text);
