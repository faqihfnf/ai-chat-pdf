"use client";

import dynamic from "next/dynamic";
import type { PdfViewerProps } from "./PdfViewerImpl";

// pdf.js needs the browser (canvas, worker), so the viewer is loaded on the client only.
const PdfViewer = dynamic<PdfViewerProps>(() => import("./PdfViewerImpl"), {
  ssr: false,
  loading: () => <p className="py-16 text-center text-sm text-ink-2">Menyiapkan penampil PDF…</p>,
});

export default PdfViewer;
export type { ViewerQuote, ViewerTarget } from "./PdfViewerImpl";
