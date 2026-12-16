"use client";

import { useState } from "react";
import { RotateCcw, RotateCw } from "lucide-react";
import PdfThumbGrid from "@/components/pdf/PdfThumbGrid";
import PageThumb from "@/components/tools/PageThumb";
import ToolDone from "@/components/tools/ToolDone";
import ToolFrame from "@/components/tools/ToolFrame";
import ToolUploadStage from "@/components/tools/ToolUploadStage";
import ToolWorkspace, { CanvasLabel, Field, Hint, inputClass, RunButton, SidebarTitle, Stats, ToolProcessing } from "@/components/tools/ToolWorkspace";
import { FILE_UPLOAD_LIMITS } from "@/constant/file-upload-limit";
import { useToolRun } from "@/hooks/useToolRun";
import { formatFileSize } from "@/lib/format-file-size";
import { normalizeAngle, rotatePdf } from "@/lib/pdf-tools/rotate";
import { getTool } from "@/lib/tools";

const tool = getTool("rotate")!;
const { maxFileSize } = FILE_UPLOAD_LIMITS.ROTATE_PDF;

const pageButton = "flex size-11 items-center justify-center rounded-md border border-line bg-surface text-ink-2 transition-colors hover:border-brand-ink hover:text-ink sm:size-8";
const bulkButton = "inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface text-sm font-semibold text-ink transition-colors hover:border-brand-ink sm:h-10";

export default function RotateTool() {
  const { stage, setStage, result, run, reset } = useToolRun();
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  // Extra clockwise rotation per page, in degrees. Not normalized, so the preview turns
  // the short way when going from 270 to 360.
  const [rotations, setRotations] = useState<number[]>([]);
  const [outputName, setOutputName] = useState("");

  function pickFile([picked]: File[]) {
    setFile(picked);
    setPageCount(0);
    setRotations([]);
    setOutputName(`${picked.name.replace(/\.pdf$/i, "")}_rotated`);
    setStage("workspace");
  }

  function onPageCount(count: number) {
    setPageCount(count);
    // The grid remounts after a failed run; keep the angles the user already set.
    setRotations((current) => (current.length === count ? current : Array(count).fill(0)));
  }

  const rotatePage = (index: number, by: number) => setRotations((current) => current.map((angle, i) => (i === index ? angle + by : angle)));
  const rotateAll = (by: number) => setRotations((current) => current.map((angle) => angle + by));
  const changed = rotations.filter((angle) => normalizeAngle(angle) !== 0).length;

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
                <CanvasLabel>Pratinjau Orientasi ({pageCount} halaman)</CanvasLabel>
                <button
                  type="button"
                  onClick={() => setRotations((current) => current.map(() => 0))}
                  disabled={changed === 0}
                  className="h-11 rounded-lg border border-line px-3 text-xs font-medium text-ink-2 transition-colors hover:border-brand-ink hover:text-ink disabled:opacity-40 sm:h-8"
                >
                  Reset 0°
                </button>
              </div>
              <PdfThumbGrid
                file={file}
                onPageCount={onPageCount}
                className="grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-3"
                renderItem={(pageNumber, renderPage) => {
                  const index = pageNumber - 1;
                  const angle = rotations[index] ?? 0;
                  return (
                    <PageThumb
                      key={pageNumber}
                      pageNumber={pageNumber}
                      note={`${normalizeAngle(angle)}°`}
                      tone={normalizeAngle(angle) ? "selected" : "default"}
                      footer={
                        <div className="mt-1.5 flex justify-center gap-1.5">
                          <button type="button" onClick={() => rotatePage(index, -90)} aria-label={`Putar halaman ${pageNumber} ke kiri`} className={pageButton}>
                            <RotateCcw className="size-3.5" aria-hidden="true" />
                          </button>
                          <button type="button" onClick={() => rotatePage(index, 90)} aria-label={`Putar halaman ${pageNumber} ke kanan`} className={pageButton}>
                            <RotateCw className="size-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      }
                    >
                      {/* Square box so portrait and landscape both fit while turning. */}
                      <div className="flex aspect-square w-full items-center justify-center">
                        <div style={{ transform: `rotate(${angle}deg)` }} className="transition-transform duration-200">
                          {renderPage({ width: 74 })}
                        </div>
                      </div>
                    </PageThumb>
                  );
                }}
              />
            </>
          }
          sidebar={
            <>
              <SidebarTitle>Kontrol Rotasi Massal</SidebarTitle>
              <div className="space-y-3">
                <button type="button" onClick={() => rotateAll(-90)} disabled={!pageCount} className={bulkButton}>
                  <RotateCcw className="size-4" aria-hidden="true" /> Putar Semua 90° Kiri
                </button>
                <button type="button" onClick={() => rotateAll(90)} disabled={!pageCount} className={bulkButton}>
                  <RotateCw className="size-4" aria-hidden="true" /> Putar Semua 90° Kanan
                </button>
                <div className="pt-1">
                  <Field id="rotate-name" label="Nama File Hasil">
                    <input id="rotate-name" type="text" value={outputName} onChange={(event) => setOutputName(event.target.value)} className={inputClass} />
                  </Field>
                </div>
                <Stats rows={[{ label: "Halaman diubah", value: `${changed} / ${pageCount}`, accent: changed > 0 }]} />
                <RunButton disabled={changed === 0} onClick={() => run(() => rotatePdf(file, rotations), { baseName: outputName, summary: () => `${changed} dari ${pageCount} halaman diputar.` })}>
                  Terapkan Rotasi
                </RunButton>
                {changed === 0 && <Hint>Putar minimal 1 halaman.</Hint>}
              </div>
            </>
          }
        />
      )}

      {stage === "processing" && <ToolProcessing label="Memutar halaman…" />}
      {stage === "done" && result && <ToolDone result={result} onReset={reset} />}
    </ToolFrame>
  );
}
