"use client";

import { useCallback, useState } from "react";
import PdfThumbGrid from "@/components/pdf/PdfThumbGrid";
import { EDGE_MARGIN, splitPosition, type TextPosition } from "@/lib/pdf-tools/page-text";

export type PreviewText = { position: TextPosition; text: string; fontSize: number };

const MAX_PREVIEW_WIDTH = 420;

// One page with text laid over it where pdf-lib will draw it (page numbers, header, footer).
// size is the page as displayed, from visualPageSizes, so rotated pages line up.
export default function PageTextPreview({ file, pageIndex, size, texts }: { file: File; pageIndex: number; size?: { width: number; height: number }; texts: PreviewText[] }) {
  const [boxWidth, setBoxWidth] = useState(0);

  const measure = useCallback((element: HTMLDivElement | null) => {
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setBoxWidth(Math.floor(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const previewWidth = Math.min(boxWidth, MAX_PREVIEW_WIDTH);
  const scale = size ? previewWidth / size.width : 0;

  return (
    <div ref={measure} className="w-full">
      {previewWidth > 0 && (
        <PdfThumbGrid
          file={file}
          width={previewWidth}
          className="flex justify-center"
          renderItem={(pageNumber, renderPage) =>
            pageNumber === pageIndex + 1 ? (
              <div key={pageNumber} className="relative overflow-hidden rounded-md border border-line bg-white shadow-sm">
                {renderPage()}
                {size &&
                  texts.map(({ position, text, fontSize }) => {
                    if (!text) return null;
                    const [vertical, horizontal] = splitPosition(position);
                    return (
                      <span
                        key={position}
                        aria-hidden="true"
                        className="pointer-events-none absolute leading-none whitespace-nowrap text-[#18181b]"
                        style={{
                          fontFamily: "Helvetica, Arial, sans-serif",
                          fontSize: fontSize * scale,
                          [vertical === "top" ? "top" : "bottom"]: `${(EDGE_MARGIN / size.height) * 100}%`,
                          ...(horizontal === "center" ? { left: "50%", transform: "translateX(-50%)" } : { [horizontal]: `${(EDGE_MARGIN / size.width) * 100}%` }),
                        }}
                      >
                        {text}
                      </span>
                    );
                  })}
              </div>
            ) : null
          }
        />
      )}
    </div>
  );
}
