"use client";

import { useCallback, useState } from "react";
import PdfThumbGrid from "@/components/pdf/PdfThumbGrid";
import ToolDone from "@/components/tools/ToolDone";
import ToolFrame from "@/components/tools/ToolFrame";
import ToolUploadStage from "@/components/tools/ToolUploadStage";
import ToolWorkspace, { CanvasLabel, Field, inputClass, RunButton, SidebarTitle, ToolProcessing } from "@/components/tools/ToolWorkspace";
import { FILE_UPLOAD_LIMITS } from "@/constant/file-upload-limit";
import { useToolRun } from "@/hooks/useToolRun";
import { formatFileSize } from "@/lib/format-file-size";
import { loadPdf, PdfToolError } from "@/lib/pdf-tools/load";
import { addPageNumbers, formatNumber, NUMBER_MARGIN, pageLabels, visualPageSizes, type NumberFormat, type NumberPosition } from "@/lib/pdf-tools/page-numbers";
import { getTool } from "@/lib/tools";
import { cn } from "@/lib/utils";

const tool = getTool("page-numbers")!;
const { maxFileSize } = FILE_UPLOAD_LIMITS.PAGE_NUMBERS_PDF;
const MAX_PREVIEW_WIDTH = 420;

const POSITIONS: { id: NumberPosition; label: string }[] = [
  { id: "top-left", label: "Kiri atas" },
  { id: "top-center", label: "Tengah atas" },
  { id: "top-right", label: "Kanan atas" },
  { id: "bottom-left", label: "Kiri bawah" },
  { id: "bottom-center", label: "Tengah bawah" },
  { id: "bottom-right", label: "Kanan bawah" },
];

const FORMATS: NumberFormat[] = ["n", "n-of-total", "page-n", "page-n-of-total"];

const SIZES = [
  { pt: 9, label: "Kecil" },
  { pt: 11, label: "Sedang" },
  { pt: 14, label: "Besar" },
];

const choice = (active: boolean) =>
  cn("min-h-11 rounded-lg border px-2 text-xs transition-colors sm:min-h-8", active ? "border-brand-ink bg-brand-soft font-semibold text-brand-ink" : "border-line font-medium text-ink-2 hover:border-line-strong hover:text-ink");

export default function PageNumbersTool() {
  const { stage, setStage, result, run, reset } = useToolRun();
  const [file, setFile] = useState<File | null>(null);
  const [sizes, setSizes] = useState<{ width: number; height: number }[]>([]);
  const [loadError, setLoadError] = useState("");
  const [boxWidth, setBoxWidth] = useState(0);
  const [position, setPosition] = useState<NumberPosition>("bottom-center");
  const [format, setFormat] = useState<NumberFormat>("n");
  const [fontSize, setFontSize] = useState(11);
  const [startText, setStartText] = useState("1");
  const [skipFirst, setSkipFirst] = useState(false);
  const [outputName, setOutputName] = useState("");

  function pickFile([picked]: File[]) {
    setFile(picked);
    setSizes([]);
    setLoadError("");
    setOutputName(`${picked.name.replace(/\.pdf$/i, "")}_bernomor`);
    setStage("workspace");
    // Page sizes as displayed, so the preview puts the number where pdf-lib will.
    loadPdf(picked)
      .then((doc) => setSizes(visualPageSizes(doc.getPages())))
      .catch((error) => setLoadError(error instanceof PdfToolError ? error.message : "PDF ini tidak bisa dibaca."));
  }

  const measure = useCallback((element: HTMLDivElement | null) => {
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setBoxWidth(Math.floor(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const pageCount = sizes.length;
  const startAt = Number(startText);
  const startValid = startText.trim() !== "" && Number.isInteger(startAt) && startAt >= 0 && startAt <= 9999;
  const tooShort = skipFirst && pageCount === 1;
  const labels = pageCount && startValid ? pageLabels(pageCount, { format, startAt, skipFirst }) : [];
  const previewIndex = skipFirst && pageCount > 1 ? 1 : 0;
  const previewSize = sizes[previewIndex];
  const previewWidth = Math.min(boxWidth, MAX_PREVIEW_WIDTH);
  const scale = previewSize ? previewWidth / previewSize.width : 0;
  const [vertical, horizontal] = position.split("-");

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
                <CanvasLabel>Pratinjau Halaman {previewIndex + 1}</CanvasLabel>
              </div>
              {loadError && (
                <p role="alert" className="mb-4 rounded-lg border border-danger-line bg-danger-soft px-4 py-3 text-sm text-danger">
                  {loadError}
                </p>
              )}
              <div ref={measure} className="w-full">
                {previewWidth > 0 && !loadError && (
                  <PdfThumbGrid
                    file={file}
                    width={previewWidth}
                    className="flex justify-center"
                    renderItem={(pageNumber, renderPage) =>
                      pageNumber === previewIndex + 1 ? (
                        <div key={pageNumber} className="relative overflow-hidden rounded-md border border-line bg-white shadow-sm">
                          {renderPage()}
                          {previewSize && labels[previewIndex] && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute leading-none whitespace-nowrap text-[#18181b]"
                              style={{
                                fontFamily: "Helvetica, Arial, sans-serif",
                                fontSize: fontSize * scale,
                                [vertical === "top" ? "top" : "bottom"]: `${(NUMBER_MARGIN / previewSize.height) * 100}%`,
                                ...(horizontal === "center"
                                  ? { left: "50%", transform: "translateX(-50%)" }
                                  : { [horizontal]: `${(NUMBER_MARGIN / previewSize.width) * 100}%` }),
                              }}
                            >
                              {labels[previewIndex]}
                            </span>
                          )}
                        </div>
                      ) : null
                    }
                  />
                )}
              </div>
              <p className="mt-3 text-center text-[11px] text-ink-3">
                {skipFirst ? "Halaman pertama dibiarkan tanpa nomor. " : ""}
                {labels.length > 0 && `Halaman terakhir: ${labels[labels.length - 1]}`}
              </p>
            </>
          }
          sidebar={
            <>
              <SidebarTitle>Pengaturan Nomor</SidebarTitle>
              <div className="space-y-4">
                <fieldset>
                  <legend className="mb-1.5 text-xs font-medium text-ink-2">Posisi</legend>
                  <div className="grid grid-cols-3 gap-1.5">
                    {POSITIONS.map((item) => (
                      <button key={item.id} type="button" aria-pressed={position === item.id} onClick={() => setPosition(item.id)} className={choice(position === item.id)}>
                        {item.label}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <fieldset>
                  <legend className="mb-1.5 text-xs font-medium text-ink-2">Format</legend>
                  <div className="grid grid-cols-2 gap-1.5">
                    {FORMATS.map((item) => (
                      <button key={item} type="button" aria-pressed={format === item} onClick={() => setFormat(item)} className={choice(format === item)}>
                        {formatNumber(item, 1, 12)}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <fieldset>
                  <legend className="mb-1.5 text-xs font-medium text-ink-2">Ukuran Teks</legend>
                  <div className="grid grid-cols-3 gap-1.5">
                    {SIZES.map((item) => (
                      <button key={item.pt} type="button" aria-pressed={fontSize === item.pt} onClick={() => setFontSize(item.pt)} className={choice(fontSize === item.pt)}>
                        {item.label}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <Field id="pn-start" label="Mulai dari Nomor">
                  <input
                    id="pn-start"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={9999}
                    value={startText}
                    onChange={(event) => setStartText(event.target.value)}
                    aria-invalid={!startValid || undefined}
                    className={cn(inputClass, !startValid && "border-danger")}
                  />
                </Field>
                {!startValid && <p className="-mt-2 text-[11px] text-danger">Isi bilangan bulat 0 sampai 9999.</p>}

                <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-xs text-ink-2 sm:min-h-0">
                  <input type="checkbox" checked={skipFirst} onChange={(event) => setSkipFirst(event.target.checked)} className="size-4 cursor-pointer accent-brand-ink" />
                  Lewati halaman pertama (sampul)
                </label>
                {tooShort && <p className="-mt-2 text-[11px] text-danger">PDF ini hanya 1 halaman, jadi tidak ada yang diberi nomor.</p>}

                <Field id="pn-name" label="Nama File Hasil">
                  <input id="pn-name" type="text" value={outputName} onChange={(event) => setOutputName(event.target.value)} className={inputClass} />
                </Field>

                <RunButton
                  disabled={!pageCount || !startValid || tooShort}
                  onClick={() => run(() => addPageNumbers(file, { position, format, fontSize, startAt, skipFirst }), { baseName: outputName, summary: () => "Nomor halaman sudah ditambahkan." })}
                >
                  Tambahkan Nomor
                </RunButton>
              </div>
            </>
          }
        />
      )}

      {stage === "processing" && <ToolProcessing label="Menambahkan nomor halaman…" />}
      {stage === "done" && result && <ToolDone result={result} onReset={reset} />}
    </ToolFrame>
  );
}
