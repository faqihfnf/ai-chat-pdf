// Shared by the upload route (enforced) and the upload UI (hints only).
export const MAX_DOCUMENTS_PER_USER = 3;
export const MAX_PDF_SIZE_MB = 10;
export const MAX_PDF_SIZE_BYTES = MAX_PDF_SIZE_MB * 1024 * 1024;
/** Pages LlamaParse reads per document; later pages are not indexed. */
export const MAX_PARSE_PAGES = 50;

/** Questions a user may ask per rolling 24 hours, across all their documents. */
export const MAX_MESSAGES_PER_DAY = 50;

/** Compress runs a user may start per rolling 24 hours. Each one costs iLovePDF credits. */
export const MAX_COMPRESS_PER_DAY = 10;
