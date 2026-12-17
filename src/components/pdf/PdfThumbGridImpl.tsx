"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Loader } from "lucide-react";
import { Document, Page, pdfjs } from "react-pdf";

// Must be set in the module that renders react-pdf components.
pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

export type RenderPage = (options?: { rotate?: number; width?: number }) => ReactNode;

export type PdfThumbGridProps = {
  file: File;
  /** Thumbnail width in CSS pixels. */
  width?: number;
  onPageCount?: (count: number) => void;
  renderItem: (pageNumber: number, renderPage: RenderPage) => ReactNode;
  /** Page numbers in the order to render them. Defaults to 1..N. */
  order?: number[];
  className?: string;
};

export default function PdfThumbGridImpl({ file, width = 132, onPageCount, renderItem, order, className }: PdfThumbGridProps) {
  const [pageCount, setPageCount] = useState(0);
  const pages = useMemo(() => Array.from({ length: pageCount }, (_, i) => i + 1), [pageCount]);

  return (
    <Document
      file={file}
      // Without this, react-pdf 11 suspends while each page loads (the grid blinks) and throws
      // load errors to the route instead of showing the error message below.
      suspense={false}
      onLoadSuccess={({ numPages }) => {
        setPageCount(numPages);
        onPageCount?.(numPages);
      }}
      loading={
        <p role="status" className="flex items-center justify-center gap-2 py-12 text-sm text-ink-2">
          <Loader className="size-4 animate-spin" aria-hidden="true" /> Membaca halaman PDF…
        </p>
      }
      error={
        <p role="alert" className="rounded-lg border border-danger-line bg-danger-soft px-4 py-3 text-sm text-danger">
          PDF ini tidak bisa dibaca. Mungkin file rusak atau dikunci kata sandi.
        </p>
      }
      className={className}
    >
      {(order && order.length === pageCount ? order : pages).map((pageNumber) =>
        renderItem(pageNumber, (options) => (
          <Page
            pageNumber={pageNumber}
            width={options?.width ?? width}
            rotate={options?.rotate}
            renderTextLayer={false}
            renderAnnotationLayer={false}
            loading={<div style={{ width: options?.width ?? width, aspectRatio: "1 / 1.414" }} className="animate-pulse bg-subtle" />}
          />
        ))
      )}
    </Document>
  );
}
