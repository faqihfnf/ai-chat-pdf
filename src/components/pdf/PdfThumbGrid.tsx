"use client";

import dynamic from "next/dynamic";
import type { PdfThumbGridProps } from "./PdfThumbGridImpl";

// pdf.js needs the browser (canvas, worker), so it is loaded on the client only and
// only on pages that show thumbnails.
const PdfThumbGrid = dynamic<PdfThumbGridProps>(() => import("./PdfThumbGridImpl"), {
  ssr: false,
  loading: () => <p className="py-12 text-center text-sm text-ink-2">Menyiapkan pratinjau…</p>,
});

export default PdfThumbGrid;
export type { RenderPage } from "./PdfThumbGridImpl";
