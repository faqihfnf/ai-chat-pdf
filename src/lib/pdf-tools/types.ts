/** What a browser-side PDF tool returns: the file bytes, its type, and an optional summary for the user. */
export type ProcessedFile = { data: Uint8Array | Blob; extension: "pdf" | "zip" | "jpg" | "png"; message?: string };
