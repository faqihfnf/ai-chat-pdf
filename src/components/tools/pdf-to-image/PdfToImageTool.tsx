"use client";

import { useState } from "react";
import PdfThumbGrid from "@/components/pdf/PdfThumbGrid";
import PageThumb from "@/components/tools/PageThumb";
import ToolDone from "@/components/tools/ToolDone";
import ToolFrame from "@/components/tools/ToolFrame";
import ToolUploadStage from "@/components/tools/ToolUploadStage";
import ToolWorkspace, { CanvasLabel, Field, Hint, inputClass, RunButton, SidebarTitle, Stats, ToolProcessing } from "@/components/tools/ToolWorkspace";
import { FILE_UPLOAD_LIMITS } from "@/constant/file-upload-limit";
import { useToolRun } from "@/hooks/useToolRun";
import { formatFileSize } from "@/lib/format-file-size";
import { formatPageSelection } from "@/lib/pdf-tools/pages";
import { IMAGE_FORMATS, IMAGE_SCALE, MAX_IMAGE_PAGES, pdfToImages, type ImageFormat, type ImageQuality } from "@/lib/pdf-tools/pdf-to-image";
import { getTool } from "@/lib/tools";
import { cn } from "@/lib/utils";

const { maxFileSize } = FILE_UPLOAD_LIMITS.PDF_TO_IMAGE;

const QUALITIES: { id: ImageQuality; label: string; note: string }[] = [
  { id: "medium", label: "Sedang", note: `${IMAGE_SCALE.medium * 72} dpi, cukup untuk layar` },
  { id: "high", label: "Tinggi", note: `${IMAGE_SCALE.high * 72} dpi, untuk dicetak` },
];

const firstPages = (count: number) => Array.from({ length: Math.min(count, MAX_IMAGE_PAGES) }, (_, i) => i);

// One component for PDF to JPG and PDF to PNG; only the output format differs.
export default function PdfToImageTool({ format }: { format: ImageFormat }) {
  const tool = getTool(`pdf-to-${format}`)!;
  const { label } = IMAGE_FORMATS[format];
  const { stage, setStage, result, run, reset } = useToolRun();
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [quality, setQuality] = useState<ImageQuality>("medium");
  const [outputName, setOutputName] = useState("");
  const [progress, setProgress] = useState(0);

  function pickFile([picked]: File[]) {
    setFile(picked);
    setPageCount(0);
    setSelected([]);
    setOutputName(picked.name.replace(/\.pdf$/i, ""));
    setStage("workspace");
  }

  function onPageCount(count: number) {
    setPageCount(count);
    // The grid remounts after a failed run; keep the user's selection.
    setSelected((current) => (current.length && current.every((index) => index < count) ? current : firstPages(count)));
  }

  function togglePage(index: number) {
    setSelected((current) => (current.includes(index) ? current.filter((page) => page !== index) : [...current, index].sort((a, b) => a - b)));
  }

  const allSelected = pageCount > 0 && selected.length === Math.min(pageCount, MAX_IMAGE_PAGES);
  const tooMany = selected.length > MAX_IMAGE_PAGES;

  function convert() {
    if (!file) return;
    setProgress(0);
    const total = selected.length;
    run(() => pdfToImages(file, { pages: selected, quality, format, baseName: outputName.trim() || "Pedeef" }, setProgress), {
      baseName: total === 1 ? `${outputName}_hal-${selected[0] + 1}` : outputName,
      summary: () => `Halaman sudah diubah menjadi ${label}.`,
    });
  }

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
                  Klik halaman untuk memilih ({selected.length}/{pageCount} dipilih)
                </CanvasLabel>
                {pageCount > 0 && (
                  <button type="button" onClick={() => setSelected(allSelected ? [] : firstPages(pageCount))} className="h-11 rounded-lg px-2 text-xs font-semibold text-brand-ink hover:underline sm:h-8">
                    {allSelected ? "Batal Pilih Semua" : pageCount > MAX_IMAGE_PAGES ? `Pilih ${MAX_IMAGE_PAGES} Pertama` : "Pilih Semua"}
                  </button>
                )}
              </div>
              <PdfThumbGrid
                file={file}
                width={128}
                onPageCount={onPageCount}
                className="grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-3"
                renderItem={(pageNumber, renderPage) => {
                  const index = pageNumber - 1;
                  const pressed = selected.includes(index);
                  return (
                    <PageThumb key={pageNumber} pageNumber={pageNumber} onToggle={() => togglePage(index)} pressed={pressed} toggleLabel={`Pilih halaman ${pageNumber}`} tone={pressed ? "selected" : "default"}>
                      {renderPage({ width: 108 })}
                    </PageThumb>
                  );
                }}
              />
            </>
          }
          sidebar={
            <>
              <SidebarTitle>Pengaturan Gambar</SidebarTitle>
              <div className="space-y-4">
                <fieldset>
                  <legend className="mb-1.5 text-xs font-medium text-ink-2">Kualitas</legend>
                  <div className="grid grid-cols-2 gap-1.5">
                    {QUALITIES.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={quality === item.id}
                        onClick={() => setQuality(item.id)}
                        className={cn(
                          "flex min-h-11 flex-col items-start rounded-lg border px-3 py-2 text-left transition-colors",
                          quality === item.id ? "border-brand-ink bg-brand-soft" : "border-line hover:border-line-strong"
                        )}
                      >
                        <span className={cn("text-xs font-semibold", quality === item.id ? "text-brand-ink" : "text-ink")}>{item.label}</span>
                        <span className="text-[11px] text-ink-2">{item.note}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>

                <Field id="image-name" label="Nama File Hasil">
                  <input id="image-name" type="text" value={outputName} onChange={(event) => setOutputName(event.target.value)} className={inputClass} />
                </Field>

                <Stats
                  rows={[
                    { label: "Halaman dipilih", value: selected.length ? formatPageSelection(selected) : "-" },
                    { label: "Hasil", value: selected.length > 1 ? `${selected.length} ${label} dalam ZIP` : selected.length === 1 ? `1 file ${label}` : "-", accent: selected.length > 0 },
                  ]}
                />

                <RunButton disabled={selected.length === 0 || tooMany} onClick={convert}>
                  Ubah ke {label}
                </RunButton>
                {selected.length === 0 && <Hint>Pilih minimal 1 halaman.</Hint>}
                {tooMany && <Hint>Maksimal {MAX_IMAGE_PAGES} halaman sekali proses.</Hint>}
                {pageCount > MAX_IMAGE_PAGES && !tooMany && <p className="text-center text-[11px] text-ink-3">PDF ini punya {pageCount} halaman. Ubah paling banyak {MAX_IMAGE_PAGES} halaman sekali proses supaya browser tidak kehabisan memori.</p>}
              </div>
            </>
          }
        />
      )}

      {stage === "processing" && <ToolProcessing label={`Mengubah halaman ${Math.min(progress + 1, selected.length)} dari ${selected.length}…`} />}
      {stage === "done" && result && <ToolDone result={result} onReset={reset} />}
    </ToolFrame>
  );
}
