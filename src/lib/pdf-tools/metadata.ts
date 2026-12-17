import { PDFDict, PDFName, type PDFDocument } from "pdf-lib";
import type { ProcessedFile } from "@/lib/pdf-tools/types";
import { loadPdf } from "./load";

export type MetadataFields = { title: string; author: string; subject: string; keywords: string };

export type PdfMetadata = MetadataFields & {
  creator?: string;
  producer?: string;
  created?: Date;
  modified?: Date;
  pageCount: number;
};

export const METADATA_LABELS: Record<keyof MetadataFields, string> = { title: "Judul", author: "Penulis", subject: "Subjek", keywords: "Kata Kunci" };

const INFO_KEYS: Record<keyof MetadataFields, string> = { title: "Title", author: "Author", subject: "Subject", keywords: "Keywords" };

// pdf-lib rewrites Producer and ModDate on load unless told not to, which would show its own
// name instead of what the file really says.
const KEEP_METADATA = { updateMetadata: false };

// A malformed date string makes pdf-lib throw; treat it as missing.
function safeDate(read: () => Date | undefined) {
  try {
    const date = read();
    return date && !Number.isNaN(date.getTime()) ? date : undefined;
  } catch {
    return undefined;
  }
}

function infoDict(doc: PDFDocument) {
  const ref = doc.context.trailerInfo.Info;
  const dict = ref ? doc.context.lookup(ref) : undefined;
  return dict instanceof PDFDict ? dict : undefined;
}

export async function readMetadata(file: File): Promise<PdfMetadata> {
  const doc = await loadPdf(file, KEEP_METADATA);
  return {
    title: doc.getTitle() ?? "",
    author: doc.getAuthor() ?? "",
    subject: doc.getSubject() ?? "",
    keywords: doc.getKeywords() ?? "",
    creator: doc.getCreator() || undefined,
    producer: doc.getProducer() || undefined,
    created: safeDate(() => doc.getCreationDate()),
    modified: safeDate(() => doc.getModificationDate()),
    pageCount: doc.getPageCount(),
  };
}

// Writes the four editable fields. An empty field is removed from the file, not stored as "".
// clearApp also removes Creator and Producer (the apps that made the file).
export async function writeMetadata(file: File, fields: MetadataFields, { clearApp = false } = {}): Promise<ProcessedFile> {
  const doc = await loadPdf(file, KEEP_METADATA);
  const values: MetadataFields = { title: fields.title.trim(), author: fields.author.trim(), subject: fields.subject.trim(), keywords: fields.keywords.trim() };

  if (values.title) doc.setTitle(values.title);
  if (values.author) doc.setAuthor(values.author);
  if (values.subject) doc.setSubject(values.subject);
  // setKeywords joins its list with spaces; one item keeps the user's own separators.
  if (values.keywords) doc.setKeywords([values.keywords]);
  doc.setModificationDate(new Date());

  const info = infoDict(doc);
  for (const key of Object.keys(INFO_KEYS) as (keyof MetadataFields)[]) {
    if (!values[key]) info?.delete(PDFName.of(INFO_KEYS[key]));
  }
  if (clearApp) {
    info?.delete(PDFName.of("Creator"));
    info?.delete(PDFName.of("Producer"));
  }

  // The XMP stream holds a second copy of the old values, and some readers prefer it over the
  // fields written above. pdf-lib cannot update XMP, so drop it.
  doc.catalog.delete(PDFName.of("Metadata"));

  return { data: await doc.save(), extension: "pdf" };
}
