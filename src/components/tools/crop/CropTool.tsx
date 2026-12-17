"use client";

import { useCallback, useRef, useState, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import PdfThumbGrid from "@/components/pdf/PdfThumbGrid";
import ToolDone from "@/components/tools/ToolDone";
import ToolFrame from "@/components/tools/ToolFrame";
import ToolUploadStage from "@/components/tools/ToolUploadStage";
import ToolWorkspace, { CanvasLabel, choiceClass, Field, Hint, inputClass, RunButton, SidebarTitle, ToolProcessing } from "@/components/tools/ToolWorkspace";
import { FILE_UPLOAD_LIMITS } from "@/constant/file-upload-limit";
import { useToolRun } from "@/hooks/useToolRun";
import { formatFileSize } from "@/lib/format-file-size";
import { cropPdf, marginsValid, MIN_KEEP, POINTS_PER_MM, type CropMargins } from "@/lib/pdf-tools/crop";
import { loadPdf, PdfToolError } from "@/lib/pdf-tools/load";
import { visualPageSizes } from "@/lib/pdf-tools/page-text";
import { getTool } from "@/lib/tools";
import { cn } from "@/lib/utils";

const tool = getTool("crop")!;
const { maxFileSize } = FILE_UPLOAD_LIMITS.CROP_PDF;

const MAX_STAGE_WIDTH = 560;
const START: CropMargins = { top: 0.05, right: 0.05, bottom: 0.05, left: 0.05 };
const SIDES: { key: keyof CropMargins; label: string }[] = [
  { key: "top", label: "Atas" },
  { key: "bottom", label: "Bawah" },
  { key: "left", label: "Kiri" },
  { key: "right", label: "Kanan" },
];
type Handle = "move" | "top-left" | "top-right" | "bottom-left" | "bottom-right";
const CORNERS: Exclude<Handle, "move">[] = ["top-left", "top-right", "bottom-left", "bottom-right"];

const pageButton = "flex size-11 items-center justify-center rounded-lg border border-line text-ink-2 transition-colors hover:border-brand-ink hover:text-ink disabled:opacity-40 sm:size-9";

// Keeps each margin at 0 or more and leaves at least MIN_KEEP of the page on each axis.
function settle(next: CropMargins, moved: (keyof CropMargins)[]): CropMargins {
  const result = { ...next };
  for (const key of ["top", "right", "bottom", "left"] as const) result[key] = Math.max(0, result[key]);
  const fix = (a: "left" | "top", b: "right" | "bottom") => {
    const over = result[a] + result[b] - (1 - MIN_KEEP);
    if (over <= 0) return;
    const side = moved.includes(a) ? a : b;
    result[side] -= over;
  };
  fix("left", "right");
  fix("top", "bottom");
  return result;
}

function dragMargins(start: CropMargins, handle: Handle, dx: number, dy: number): CropMargins {
  if (handle === "move") {
    const x = Math.min(Math.max(dx, -start.left), start.right);
    const y = Math.min(Math.max(dy, -start.top), start.bottom);
    return { top: start.top + y, bottom: start.bottom - y, left: start.left + x, right: start.right - x };
  }
  const vertical = handle.startsWith("top") ? "top" : "bottom";
  const horizontal = handle.endsWith("left") ? "left" : "right";
  const next = {
    ...start,
    [vertical]: vertical === "top" ? start.top + dy : start.bottom - dy,
    [horizontal]: horizontal === "left" ? start.left + dx : start.right - dx,
  };
  return settle(next, [vertical, horizontal]);
}

function CropStage({ file, page, margins, onChange }: { file: File; page: number; margins: CropMargins; onChange: (margins: CropMargins) => void }) {
  const [boxWidth, setBoxWidth] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ handle: Handle; x: number; y: number; start: CropMargins } | null>(null);

  const measure = useCallback((element: HTMLDivElement | null) => {
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setBoxWidth(Math.floor(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  function start(event: PointerEvent<HTMLElement>, handle: Handle) {
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { handle, x: event.clientX, y: event.clientY, start: margins };
  }

  function move(event: PointerEvent<HTMLElement>) {
    const current = drag.current;
    const rect = stage.current?.getBoundingClientRect();
    if (!current || !rect) return;
    onChange(dragMargins(current.start, current.handle, (event.clientX - current.x) / rect.width, (event.clientY - current.y) / rect.height));
  }

  const end = () => (drag.current = null);
  const width = Math.min(boxWidth, MAX_STAGE_WIDTH);

  return (
    <div ref={measure} className="w-full">
      {width > 0 && (
        <PdfThumbGrid
          file={file}
          width={width}
          className="flex justify-center"
          renderItem={(pageNumber, renderPage) =>
            pageNumber === page + 1 ? (
              <div key={pageNumber} ref={stage} className="relative touch-none overflow-hidden rounded-md border border-line bg-white shadow-sm select-none">
                {renderPage()}
                {/* The kept area; its huge shadow dims everything that will be cut. */}
                <div
                  aria-hidden="true"
                  onPointerDown={(event) => start(event, "move")}
                  onPointerMove={move}
                  onPointerUp={end}
                  className="absolute cursor-move border-2 border-brand-ink shadow-[0_0_0_9999px_rgb(24_24_27/0.45)]"
                  style={{ top: `${margins.top * 100}%`, left: `${margins.left * 100}%`, right: `${margins.right * 100}%`, bottom: `${margins.bottom * 100}%` }}
                >
                  {CORNERS.map((corner) => (
                    <span
                      key={corner}
                      onPointerDown={(event) => start(event, corner)}
                      onPointerMove={move}
                      onPointerUp={end}
                      className={cn(
                        "absolute size-6 rounded-sm border-2 border-white bg-brand-ink shadow sm:size-4",
                        corner.startsWith("top") ? "-top-3 sm:-top-2" : "-bottom-3 sm:-bottom-2",
                        corner.endsWith("left") ? "-left-3 cursor-nwse-resize sm:-left-2" : "-right-3 sm:-right-2",
                        (corner === "top-right" || corner === "bottom-left") && "cursor-nesw-resize"
                      )}
                    />
                  ))}
                </div>
              </div>
            ) : null
          }
        />
      )}
    </div>
  );
}

export default function CropTool() {
  const { stage, setStage, result, run, reset } = useToolRun();
  const [file, setFile] = useState<File | null>(null);
  const [sizes, setSizes] = useState<{ width: number; height: number }[]>([]);
  const [loadError, setLoadError] = useState("");
  const [page, setPage] = useState(0);
  const [margins, setMargins] = useState<CropMargins>(START);
  const [scope, setScope] = useState<"all" | "page">("all");
  const [outputName, setOutputName] = useState("");

  function pickFile([picked]: File[]) {
    setFile(picked);
    setSizes([]);
    setLoadError("");
    setPage(0);
    setMargins(START);
    setScope("all");
    setOutputName(`${picked.name.replace(/\.pdf$/i, "")}_dipotong`);
    setStage("workspace");
    loadPdf(picked)
      .then((doc) => setSizes(visualPageSizes(doc.getPages())))
      .catch((error) => setLoadError(error instanceof PdfToolError ? error.message : "PDF ini tidak bisa dibaca."));
  }

  const size = sizes[page];
  const pageCount = sizes.length;
  // Millimetres of the page on screen; the same fractions apply to pages of other sizes.
  const toMm = (key: keyof CropMargins) => (size ? Math.round((margins[key] * (key === "top" || key === "bottom" ? size.height : size.width)) / POINTS_PER_MM) : 0);
  function setMm(key: keyof CropMargins, value: string) {
    if (!size) return;
    const mm = Math.max(0, Number(value) || 0);
    const fraction = (mm * POINTS_PER_MM) / (key === "top" || key === "bottom" ? size.height : size.width);
    setMargins((current) => settle({ ...current, [key]: fraction }, [key]));
  }

  const keptMm = size ? `${Math.round((size.width * (1 - margins.left - margins.right)) / POINTS_PER_MM)} × ${Math.round((size.height * (1 - margins.top - margins.bottom)) / POINTS_PER_MM)} mm` : "-";

  return (
    <ToolFrame tool={tool}>
      {stage === "upload" && (
        <ToolUploadStage tool={tool} heading="Seret file PDF ke sini" sub={`Satu file, maksimal ${formatFileSize(maxFileSize)}`} maxSize={maxFileSize} onFiles={pickFile} />
      )}

      {stage === "workspace" && file && (
        <ToolWorkspace
          heading={file.name}
          sub={pageCount ? `${pageCount} halaman · ${formatFileSize(file.size)}` : formatFileSize(file.size)}
          onReset={reset}
          canvas={
            <>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <CanvasLabel>
                  Halaman {page + 1}
                  {pageCount ? ` dari ${pageCount}` : ""}
                </CanvasLabel>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => setPage((current) => current - 1)} disabled={page === 0} aria-label="Halaman sebelumnya" className={pageButton}>
                    <ChevronLeft className="size-4" aria-hidden="true" />
                  </button>
                  <label htmlFor="crop-page" className="sr-only">
                    Pilih halaman
                  </label>
                  <select id="crop-page" value={page} onChange={(event) => setPage(Number(event.target.value))} disabled={!pageCount} className="h-11 rounded-lg border border-line bg-canvas px-2 font-mono text-xs text-ink sm:h-9">
                    {sizes.map((_, index) => (
                      <option key={index} value={index}>
                        Hal. {index + 1}
                      </option>
                    ))}
                  </select>
                  <button type="button" onClick={() => setPage((current) => current + 1)} disabled={page >= pageCount - 1} aria-label="Halaman berikutnya" className={pageButton}>
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
              {loadError ? (
                <p role="alert" className="rounded-lg border border-danger-line bg-danger-soft px-4 py-3 text-sm text-danger">
                  {loadError}
                </p>
              ) : (
                <CropStage file={file} page={page} margins={margins} onChange={setMargins} />
              )}
              <p className="mt-3 text-center text-[11px] leading-relaxed text-ink-3">Tarik sudut kotak untuk mengatur area yang disimpan, atau geser kotaknya. Bagian gelap akan dipotong.</p>
            </>
          }
          sidebar={
            <>
              <SidebarTitle>Area Potong</SidebarTitle>
              <div className="space-y-4">
                <fieldset>
                  <legend className="mb-1.5 text-xs font-medium text-ink-2">Potong dari tepi (mm)</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {SIDES.map(({ key, label }) => (
                      <Field key={key} id={`crop-${key}`} label={label}>
                        <input id={`crop-${key}`} type="number" inputMode="numeric" min={0} value={toMm(key)} disabled={!size} onChange={(event) => setMm(key, event.target.value)} className={inputClass} />
                      </Field>
                    ))}
                  </div>
                </fieldset>

                <fieldset>
                  <legend className="mb-1.5 text-xs font-medium text-ink-2">Terapkan ke</legend>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button type="button" aria-pressed={scope === "all"} onClick={() => setScope("all")} className={choiceClass(scope === "all")}>
                      Semua halaman
                    </button>
                    <button type="button" aria-pressed={scope === "page"} onClick={() => setScope("page")} className={choiceClass(scope === "page")}>
                      Halaman {page + 1} saja
                    </button>
                  </div>
                </fieldset>

                <p className="text-xs text-ink-2">
                  Ukuran setelah dipotong: <span className="font-mono text-ink">{keptMm}</span>
                </p>

                <button type="button" onClick={() => setMargins({ top: 0, right: 0, bottom: 0, left: 0 })} className="h-11 w-full text-xs font-medium text-ink-2 hover:text-ink sm:h-8">
                  Atur ulang ke ukuran penuh
                </button>

                <Field id="crop-name" label="Nama File Hasil">
                  <input id="crop-name" type="text" value={outputName} onChange={(event) => setOutputName(event.target.value)} className={inputClass} />
                </Field>

                <RunButton
                  disabled={!pageCount || !marginsValid(margins) || Object.values(margins).every((value) => value === 0)}
                  onClick={() => run(() => cropPdf(file, margins, scope === "page" ? [page] : undefined), { baseName: outputName, summary: () => "PDF sudah dipotong." })}
                >
                  Potong PDF
                </RunButton>
                {Object.values(margins).every((value) => value === 0) && <Hint>Atur area potong dulu.</Hint>}
                <p className="text-[11px] leading-relaxed text-ink-3">
                  Bagian yang dipotong disembunyikan, bukan dihapus dari file, jadi masih bisa dikembalikan dengan aplikasi PDF lain. Untuk menghapus informasi rahasia, jangan andalkan potong.
                </p>
              </div>
            </>
          }
        />
      )}

      {stage === "processing" && <ToolProcessing label="Memotong halaman…" />}
      {stage === "done" && result && <ToolDone result={result} onReset={reset} />}
    </ToolFrame>
  );
}
