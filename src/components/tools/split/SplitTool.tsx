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
import { PdfToolError } from "@/lib/pdf-tools/load";
import { formatPageSelection, parsePageSelection } from "@/lib/pdf-tools/pages";
import { planSplit, splitPdf, type SplitMode, type SplitPart } from "@/lib/pdf-tools/split";
import { getTool } from "@/lib/tools";
import { cn } from "@/lib/utils";

const tool = getTool("split")!;
const { maxFileSize } = FILE_UPLOAD_LIMITS.SPLIT_PDF;

const MODES: { id: SplitMode; label: string; help: string }[] = [
  { id: "extract", label: "Pilih Halaman", help: "Halaman yang kamu pilih diambil menjadi satu PDF baru." },
  { id: "ranges", label: "Rentang", help: "Setiap rentang menjadi satu file. Pisahkan dengan koma, misalnya 1-3, 4-6." },
  { id: "every", label: "Pisah Semua", help: "Setiap halaman menjadi file sendiri, dikemas dalam satu ZIP." },
];

function tryPlan(mode: SplitMode, selected: number[], ranges: string, pageCount: number): { parts: SplitPart[]; error?: string } {
  try {
    return { parts: planSplit(mode, { selected, ranges }, pageCount) };
  } catch (error) {
    return { parts: [], error: error instanceof PdfToolError ? error.message : "Pengaturan belum valid." };
  }
}

export default function SplitTool() {
  const { stage, setStage, result, run, reset } = useToolRun();
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [mode, setMode] = useState<SplitMode>("extract");
  const [selected, setSelected] = useState<number[]>([]);
  const [pagesText, setPagesText] = useState("");
  const [pagesError, setPagesError] = useState("");
  const [ranges, setRanges] = useState("");
  const [outputName, setOutputName] = useState("");

  function pickFile([picked]: File[]) {
    setFile(picked);
    setPageCount(0);
    setSelected([]);
    setPagesText("");
    setPagesError("");
    setRanges("");
    setOutputName(`${picked.name.replace(/\.pdf$/i, "")}_split`);
    setStage("workspace");
  }

  function updateSelection(next: number[]) {
    setSelected(next);
    setPagesText(formatPageSelection(next));
    setPagesError("");
  }

  function togglePage(index: number) {
    updateSelection(selected.includes(index) ? selected.filter((page) => page !== index) : [...selected, index].sort((a, b) => a - b));
  }

  function applyPagesText() {
    if (!pagesText.trim()) return updateSelection([]);
    try {
      updateSelection(parsePageSelection(pagesText, pageCount));
    } catch (error) {
      setPagesError(error instanceof PdfToolError ? error.message : "Tulisan halaman belum valid.");
    }
  }

  const allSelected = pageCount > 0 && selected.length === pageCount;
  const plan = pageCount ? tryPlan(mode, selected, ranges, pageCount) : { parts: [] as SplitPart[] };
  // Which output file each page lands in, for the labels under the thumbnails.
  const fileOfPage = new Map<number, number>();
  plan.parts.forEach((part, partIndex) => part.indices.forEach((page) => fileOfPage.has(page) || fileOfPage.set(page, partIndex + 1)));
  const pagesOut = plan.parts.reduce((sum, part) => sum + part.indices.length, 0);
  const currentMode = MODES.find((item) => item.id === mode)!;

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
                <CanvasLabel>{mode === "extract" ? `Klik halaman untuk memilih (${selected.length}/${pageCount} dipilih)` : "Pratinjau pembagian file"}</CanvasLabel>
                {mode === "extract" && pageCount > 0 && (
                  <button type="button" onClick={() => updateSelection(allSelected ? [] : Array.from({ length: pageCount }, (_, i) => i))} className="h-11 rounded-lg px-2 text-xs font-semibold text-brand-ink hover:underline sm:h-8">
                    {allSelected ? "Batal Pilih Semua" : "Pilih Semua"}
                  </button>
                )}
              </div>
              <PdfThumbGrid
                file={file}
                width={128}
                onPageCount={setPageCount}
                className="grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-3"
                renderItem={(pageNumber, renderPage) => {
                  const index = pageNumber - 1;
                  const fileNumber = fileOfPage.get(index);
                  if (mode === "extract") {
                    const pressed = selected.includes(index);
                    return (
                      <PageThumb key={pageNumber} pageNumber={pageNumber} onToggle={() => togglePage(index)} pressed={pressed} toggleLabel={`Pilih halaman ${pageNumber}`} tone={pressed ? "selected" : "default"}>
                        {renderPage({ width: 108 })}
                      </PageThumb>
                    );
                  }
                  return (
                    <PageThumb key={pageNumber} pageNumber={pageNumber} note={fileNumber ? `File ${fileNumber}` : "Tidak diambil"} tone={fileNumber ? "default" : "muted"}>
                      {renderPage({ width: 108 })}
                    </PageThumb>
                  );
                }}
              />
            </>
          }
          sidebar={
            <>
              <SidebarTitle>Mode Pemisahan</SidebarTitle>
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-1.5">
                  {MODES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={mode === item.id}
                      onClick={() => setMode(item.id)}
                      className={cn(
                        "min-h-11 rounded-lg border px-1.5 text-xs font-semibold transition-colors sm:min-h-9",
                        mode === item.id ? "border-brand-ink bg-brand-soft text-brand-ink" : "border-line text-ink-2 hover:border-line-strong hover:text-ink"
                      )}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <p className="text-xs leading-relaxed text-ink-2">{currentMode.help}</p>

                {mode === "extract" && (
                  <Field id="split-pages" label="Atau ketik halaman">
                    <input
                      id="split-pages"
                      type="text"
                      inputMode="numeric"
                      value={pagesText}
                      placeholder="Contoh: 1-3, 5"
                      aria-invalid={Boolean(pagesError)}
                      aria-describedby={pagesError ? "split-pages-error" : undefined}
                      onChange={(event) => setPagesText(event.target.value)}
                      onBlur={applyPagesText}
                      onKeyDown={(event) => event.key === "Enter" && applyPagesText()}
                      className={cn(inputClass, "font-mono")}
                    />
                    {pagesError && (
                      <p id="split-pages-error" role="alert" className="mt-1 text-[11px] text-danger">
                        {pagesError}
                      </p>
                    )}
                  </Field>
                )}

                {mode === "ranges" && (
                  <Field id="split-ranges" label="Rentang halaman">
                    <input
                      id="split-ranges"
                      type="text"
                      value={ranges}
                      placeholder="Contoh: 1-3, 4-6"
                      aria-invalid={Boolean(ranges.trim() && plan.error)}
                      aria-describedby={ranges.trim() && plan.error ? "split-ranges-error" : undefined}
                      onChange={(event) => setRanges(event.target.value)}
                      className={cn(inputClass, "font-mono")}
                    />
                    {ranges.trim() && plan.error && (
                      <p id="split-ranges-error" role="alert" className="mt-1 text-[11px] text-danger">
                        {plan.error}
                      </p>
                    )}
                  </Field>
                )}

                <Field id="split-name" label={plan.parts.length > 1 ? "Nama File ZIP" : "Nama File Hasil"}>
                  <input id="split-name" type="text" value={outputName} onChange={(event) => setOutputName(event.target.value)} className={inputClass} />
                </Field>

                <Stats
                  rows={[
                    { label: "Halaman diambil", value: `${pagesOut} hlm` },
                    { label: "Hasil", value: plan.parts.length > 1 ? `${plan.parts.length} file dalam ZIP` : plan.parts.length === 1 ? "1 file PDF" : "-", accent: true },
                  ]}
                />
                <RunButton
                  disabled={plan.parts.length === 0}
                  onClick={() =>
                    run(() => splitPdf(file, plan.parts), {
                      baseName: outputName,
                      summary: () => (plan.parts.length > 1 ? `${plan.parts.length} file PDF dibuat dan dikemas dalam ZIP.` : `${pagesOut} halaman diambil menjadi PDF baru.`),
                    })
                  }
                >
                  Pisahkan PDF
                </RunButton>
                {mode === "extract" && selected.length === 0 && <Hint>Pilih minimal 1 halaman.</Hint>}
              </div>
            </>
          }
        />
      )}

      {stage === "processing" && <ToolProcessing label="Memisahkan halaman…" />}
      {stage === "done" && result && <ToolDone result={result} onReset={reset} />}
    </ToolFrame>
  );
}
