"use client";

import { useCallback, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { X } from "lucide-react";
import PdfThumbGrid from "@/components/pdf/PdfThumbGrid";
import type { SignaturePlacement } from "@/lib/pdf-tools/sign";
import type { Signature } from "./SignaturePad";

export type Placement = SignaturePlacement & { id: number };
type Size = { width: number; height: number };

const MAX_STAGE_WIDTH = 560;
export const MIN_SIGNATURE_WIDTH = 0.05;
const KEY_STEP = 0.01;
const KEY_STEP_LARGE = 0.05;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max));

/** The signature's height as a fraction of the page height, for a width given as a fraction of the page width. */
export const heightFraction = (width: number, signature: Signature, page: Size) => (width * page.width * (signature.height / signature.width)) / page.height;

/** Keeps a placement on the page: no smaller than the minimum, never past an edge. */
export function fitPlacement(placement: Placement, signature: Signature, page: Size): Placement {
  const maxWidth = Math.min(1 - placement.x, (1 - placement.y) / heightFraction(1, signature, page));
  const width = clamp(placement.width, MIN_SIGNATURE_WIDTH, Math.min(1, maxWidth));
  const x = clamp(placement.x, 0, 1 - width);
  const y = clamp(placement.y, 0, 1 - heightFraction(width, signature, page));
  return { ...placement, x, y, width };
}

type Props = {
  file: File;
  page: number;
  size?: Size;
  signature: Signature | null;
  placements: Placement[];
  onChange: (placement: Placement) => void;
  onRemove: (id: number) => void;
};

// One page with the signatures placed on it. Each copy moves by dragging or the arrow keys and
// resizes from its corner or with + and -.
export default function SignStage({ file, page, size, signature, placements, onChange, onRemove }: Props) {
  const [boxWidth, setBoxWidth] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; mode: "move" | "resize"; startX: number; startY: number; origin: Placement } | null>(null);

  const measure = useCallback((element: HTMLDivElement | null) => {
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setBoxWidth(Math.floor(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const width = Math.min(boxWidth, MAX_STAGE_WIDTH);
  const onPage = placements.filter((placement) => placement.page === page);

  function startDrag(event: PointerEvent<HTMLElement>, placement: Placement, mode: "move" | "resize") {
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: placement.id, mode, startX: event.clientX, startY: event.clientY, origin: placement };
  }

  function moveDrag(event: PointerEvent<HTMLElement>) {
    const current = drag.current;
    const rect = stage.current?.getBoundingClientRect();
    if (!current || !rect || !signature || !size) return;
    const dx = (event.clientX - current.startX) / rect.width;
    const dy = (event.clientY - current.startY) / rect.height;
    const { origin } = current;
    const next = current.mode === "move" ? { ...origin, x: origin.x + dx, y: origin.y + dy } : { ...origin, width: origin.width + dx };
    onChange(fitPlacement(next, signature, size));
  }

  function onKey(event: KeyboardEvent<HTMLButtonElement>, placement: Placement) {
    if (!signature || !size) return;
    const step = event.shiftKey ? KEY_STEP_LARGE : KEY_STEP;
    const moves: Record<string, Partial<Placement>> = {
      ArrowLeft: { x: placement.x - step },
      ArrowRight: { x: placement.x + step },
      ArrowUp: { y: placement.y - step },
      ArrowDown: { y: placement.y + step },
      "+": { width: placement.width + step },
      "=": { width: placement.width + step },
      "-": { width: placement.width - step },
    };
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      onRemove(placement.id);
    } else if (moves[event.key]) {
      event.preventDefault();
      onChange(fitPlacement({ ...placement, ...moves[event.key] }, signature, size));
    }
  }

  return (
    <div ref={measure} className="w-full">
      {width > 0 && (
        <PdfThumbGrid
          file={file}
          width={width}
          className="flex justify-center"
          renderItem={(pageNumber, renderPage) =>
            pageNumber === page + 1 ? (
              <div key={pageNumber} ref={stage} className="relative touch-none rounded-md border border-line bg-white shadow-sm select-none">
                {renderPage()}
                {signature &&
                  size &&
                  onPage.map((placement, index) => (
                    <div
                      key={placement.id}
                      className="group absolute"
                      style={{
                        left: `${placement.x * 100}%`,
                        top: `${placement.y * 100}%`,
                        width: `${placement.width * 100}%`,
                        height: `${heightFraction(placement.width, signature, size) * 100}%`,
                      }}
                    >
                      <button
                        type="button"
                        aria-label={`Tanda tangan ${index + 1} di halaman ${page + 1}. Geser dengan tombol panah, ubah ukuran dengan plus dan minus, hapus dengan Delete.`}
                        onPointerDown={(event) => startDrag(event, placement, "move")}
                        onPointerMove={moveDrag}
                        onPointerUp={() => (drag.current = null)}
                        onKeyDown={(event) => onKey(event, placement)}
                        className="block size-full cursor-move rounded-sm border border-dashed border-brand-ink/70 hover:border-solid focus-visible:border-solid"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element -- a local data URL, nothing to optimise */}
                        <img src={signature.preview} alt="" width={signature.width} height={signature.height} draggable={false} className="pointer-events-none size-full object-contain" />
                      </button>
                      <span
                        aria-hidden="true"
                        onPointerDown={(event) => startDrag(event, placement, "resize")}
                        onPointerMove={moveDrag}
                        onPointerUp={() => (drag.current = null)}
                        className="absolute -right-3 -bottom-3 size-6 cursor-nwse-resize rounded-sm border-2 border-white bg-brand-ink shadow sm:-right-2 sm:-bottom-2 sm:size-4"
                      />
                      {/* Phones remove copies from the list in the sidebar, where the buttons are full size. */}
                      <button
                        type="button"
                        aria-label={`Hapus tanda tangan ${index + 1} di halaman ${page + 1}`}
                        onClick={() => onRemove(placement.id)}
                        className="absolute -top-3 -right-3 hidden size-7 items-center justify-center rounded-full border border-line bg-surface text-ink-2 shadow-sm transition-colors hover:text-danger sm:flex"
                      >
                        <X className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
              </div>
            ) : null
          }
        />
      )}
    </div>
  );
}
