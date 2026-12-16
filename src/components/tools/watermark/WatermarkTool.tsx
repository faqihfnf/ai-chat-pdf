"use client";

import { useCallback, useState } from "react";
import PdfThumbGrid from "@/components/pdf/PdfThumbGrid";
import ToolDone from "@/components/tools/ToolDone";
import ToolFrame from "@/components/tools/ToolFrame";
import ToolUploadStage from "@/components/tools/ToolUploadStage";
import ToolWorkspace, { CanvasLabel, Field, Hint, inputClass, RunButton, SidebarTitle, ToolProcessing } from "@/components/tools/ToolWorkspace";
import { FILE_UPLOAD_LIMITS } from "@/constant/file-upload-limit";
import { useToolRun } from "@/hooks/useToolRun";
import { formatFileSize } from "@/lib/format-file-size";
import { loadPdf } from "@/lib/pdf-tools/load";
import { watermarkPdf, watermarkSpots, type WatermarkPosition } from "@/lib/pdf-tools/watermark";
import { getTool } from "@/lib/tools";
import { cn } from "@/lib/utils";

const tool = getTool("watermark")!;
const { maxFileSize } = FILE_UPLOAD_LIMITS.WATERMARK_PDF;
const MAX_PREVIEW_WIDTH = 460;

const POSITIONS: { id: WatermarkPosition; label: string }[] = [
  { id: "diagonal", label: "Diagonal" },
  { id: "center", label: "Tengah" },
  { id: "top", label: "Atas" },
  { id: "bottom", label: "Bawah" },
  { id: "tile", label: "Ubin" },
];

const COLORS = [
  { hex: "#78716c", name: "Abu-abu" },
  { hex: "#18181b", name: "Hitam" },
  { hex: "#b91c1c", name: "Merah" },
  { hex: "#1d4ed8", name: "Biru" },
  { hex: "#c2410c", name: "Oranye" },
];

const rangeClass = "h-11 w-full cursor-pointer accent-brand-ink sm:h-6";

export default function WatermarkTool() {
  const { stage, setStage, result, run, reset } = useToolRun();
  const [file, setFile] = useState<File | null>(null);
  const [pageSize, setPageSize] = useState<{ width: number; height: number } | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [boxWidth, setBoxWidth] = useState(0);
  const [text, setText] = useState("RAHASIA");
  const [position, setPosition] = useState<WatermarkPosition>("diagonal");
  const [opacity, setOpacity] = useState(30);
  const [fontSize, setFontSize] = useState(60);
  const [color, setColor] = useState(COLORS[0].hex);
  const [outputName, setOutputName] = useState("");

  function pickFile([picked]: File[]) {
    setFile(picked);
    setPageSize(null);
    setPageCount(0);
    setOutputName(`${picked.name.replace(/\.pdf$/i, "")}_watermark`);
    setStage("workspace");
    // The preview needs the first page's size in PDF points to place the text like pdf-lib does.
    loadPdf(picked)
      .then((doc) => setPageSize(doc.getPage(0).getSize()))
      .catch(() => setPageSize(null));
  }

  // Measures the preview column so the page fits on phones and stays readable on desktop.
  const measure = useCallback((element: HTMLDivElement | null) => {
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setBoxWidth(Math.floor(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const previewWidth = Math.min(boxWidth, MAX_PREVIEW_WIDTH);
  const scale = pageSize ? previewWidth / pageSize.width : 0;
  const spots = pageSize ? watermarkSpots(position, pageSize.width, pageSize.height, fontSize) : [];
  const trimmed = text.trim();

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
              <div className="mb-4">
                <CanvasLabel>Pratinjau Halaman 1</CanvasLabel>
              </div>
              <div ref={measure} className="w-full">
                {previewWidth > 0 && (
                  <PdfThumbGrid
                    file={file}
                    width={previewWidth}
                    onPageCount={setPageCount}
                    className="flex justify-center"
                    renderItem={(pageNumber, renderPage) =>
                      pageNumber === 1 ? (
                        <div key={pageNumber} className="relative overflow-hidden rounded-md border border-line bg-white shadow-sm">
                          {renderPage()}
                          {pageSize && trimmed && (
                            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
                              {spots.map((spot, index) => (
                                <span
                                  key={index}
                                  className="absolute leading-none whitespace-nowrap"
                                  style={{
                                    left: `${(spot.x / pageSize.width) * 100}%`,
                                    top: `${(1 - spot.y / pageSize.height) * 100}%`,
                                    transform: `translate(-50%, -50%) rotate(${-spot.angle}deg)`,
                                    fontFamily: "Helvetica, Arial, sans-serif",
                                    fontSize: fontSize * scale,
                                    color,
                                    opacity: opacity / 100,
                                  }}
                                >
                                  {trimmed}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : null
                    }
                  />
                )}
              </div>
              <p className="mt-3 text-center text-[11px] text-ink-3">Watermark yang sama dipasang di setiap halaman.</p>
            </>
          }
          sidebar={
            <>
              <SidebarTitle>Pengaturan Watermark</SidebarTitle>
              <div className="space-y-4">
                <Field id="wm-text" label="Teks Watermark">
                  <input id="wm-text" type="text" value={text} maxLength={60} onChange={(event) => setText(event.target.value)} className={inputClass} />
                </Field>

                <fieldset>
                  <legend className="mb-1.5 text-xs font-medium text-ink-2">Posisi</legend>
                  <div className="grid grid-cols-3 gap-1.5">
                    {POSITIONS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={position === item.id}
                        onClick={() => setPosition(item.id)}
                        className={cn(
                          "min-h-11 rounded-lg border text-xs font-medium transition-colors sm:min-h-8",
                          position === item.id ? "border-brand-ink bg-brand-soft font-semibold text-brand-ink" : "border-line text-ink-2 hover:border-line-strong hover:text-ink"
                        )}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <label htmlFor="wm-opacity" className="font-medium text-ink-2">
                      Transparansi
                    </label>
                    <span className="font-mono text-ink">{opacity}%</span>
                  </div>
                  <input id="wm-opacity" type="range" min={10} max={100} step={5} value={opacity} onChange={(event) => setOpacity(Number(event.target.value))} className={rangeClass} />
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <label htmlFor="wm-size" className="font-medium text-ink-2">
                      Ukuran Teks
                    </label>
                    <span className="font-mono text-ink">{fontSize} pt</span>
                  </div>
                  <input id="wm-size" type="range" min={12} max={120} step={2} value={fontSize} onChange={(event) => setFontSize(Number(event.target.value))} className={rangeClass} />
                </div>

                <fieldset>
                  <legend className="mb-1.5 text-xs font-medium text-ink-2">Warna</legend>
                  <div className="flex flex-wrap items-center gap-2">
                    {COLORS.map((item) => (
                      <button
                        key={item.hex}
                        type="button"
                        aria-pressed={color === item.hex}
                        aria-label={item.name}
                        title={item.name}
                        onClick={() => setColor(item.hex)}
                        className={cn("flex size-11 items-center justify-center rounded-full border-2 sm:size-8", color === item.hex ? "border-brand-ink" : "border-transparent")}
                      >
                        <span className="size-7 rounded-full border border-line sm:size-6" style={{ backgroundColor: item.hex }} />
                      </button>
                    ))}
                    <label className="flex h-11 items-center gap-1.5 text-xs text-ink-2 sm:h-8">
                      <input type="color" value={color} onChange={(event) => setColor(event.target.value)} className="size-8 cursor-pointer rounded border border-line bg-transparent sm:size-6" />
                      Warna lain
                    </label>
                  </div>
                </fieldset>

                <Field id="wm-name" label="Nama File Hasil">
                  <input id="wm-name" type="text" value={outputName} onChange={(event) => setOutputName(event.target.value)} className={inputClass} />
                </Field>

                <RunButton
                  disabled={!trimmed}
                  onClick={() =>
                    run(() => watermarkPdf(file, { text: trimmed, opacity: opacity / 100, fontSize, position, color }), {
                      baseName: outputName,
                      summary: () => `Watermark "${trimmed}" dipasang di ${pageCount || "semua"} halaman.`,
                    })
                  }
                >
                  Pasang Watermark
                </RunButton>
                {!trimmed && <Hint>Tulis teks watermark dulu.</Hint>}
              </div>
            </>
          }
        />
      )}

      {stage === "processing" && <ToolProcessing label="Memasang watermark…" />}
      {stage === "done" && result && <ToolDone result={result} onReset={reset} />}
    </ToolFrame>
  );
}
