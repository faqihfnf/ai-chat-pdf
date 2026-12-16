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
import { removePages } from "@/lib/pdf-tools/remove";
import { getTool } from "@/lib/tools";

const tool = getTool("remove")!;
const { maxFileSize } = FILE_UPLOAD_LIMITS.REMOVE_PDF;

export default function RemoveTool() {
  const { stage, setStage, result, run, reset } = useToolRun();
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [removed, setRemoved] = useState<number[]>([]);
  const [outputName, setOutputName] = useState("");

  function pickFile([picked]: File[]) {
    setFile(picked);
    setPageCount(0);
    setRemoved([]);
    setOutputName(`${picked.name.replace(/\.pdf$/i, "")}_edited`);
    setStage("workspace");
  }

  const toggle = (index: number) => setRemoved((current) => (current.includes(index) ? current.filter((page) => page !== index) : [...current, index].sort((a, b) => a - b)));
  const remaining = pageCount - removed.length;
  const tooMany = pageCount > 0 && remaining < 1;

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
                <CanvasLabel>Klik halaman yang mau dihapus ({removed.length} ditandai)</CanvasLabel>
                {removed.length > 0 && (
                  <button type="button" onClick={() => setRemoved([])} className="h-11 rounded-lg px-2 text-xs font-semibold text-brand-ink hover:underline sm:h-8">
                    Batalkan Semua
                  </button>
                )}
              </div>
              <PdfThumbGrid
                file={file}
                onPageCount={setPageCount}
                className="grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-3"
                renderItem={(pageNumber, renderPage) => {
                  const marked = removed.includes(pageNumber - 1);
                  return (
                    <PageThumb
                      key={pageNumber}
                      pageNumber={pageNumber}
                      onToggle={() => toggle(pageNumber - 1)}
                      pressed={marked}
                      toggleLabel={`Tandai halaman ${pageNumber} untuk dihapus`}
                      tone={marked ? "removed" : "default"}
                      note={marked ? "Dihapus" : undefined}
                    >
                      {renderPage({ width: 108 })}
                    </PageThumb>
                  );
                }}
              />
            </>
          }
          sidebar={
            <>
              <SidebarTitle>Ringkasan</SidebarTitle>
              <div className="space-y-4">
                <Stats
                  rows={[
                    { label: "Halaman awal", value: `${pageCount} hlm` },
                    { label: "Dihapus", value: removed.length ? formatPageSelection(removed) : "-" },
                    { label: "Sisa halaman", value: `${Math.max(remaining, 0)} hlm`, accent: true },
                  ]}
                />
                <Field id="remove-name" label="Nama File Hasil">
                  <input id="remove-name" type="text" value={outputName} onChange={(event) => setOutputName(event.target.value)} className={inputClass} />
                </Field>
                <RunButton
                  disabled={removed.length === 0 || tooMany}
                  onClick={() => run(() => removePages(file, removed), { baseName: outputName, summary: () => `${removed.length} halaman dihapus, tersisa ${remaining} halaman.` })}
                >
                  Hapus {removed.length || ""} Halaman
                </RunButton>
                {removed.length === 0 && <Hint>Klik minimal 1 halaman untuk dihapus.</Hint>}
                {tooMany && <Hint>Minimal sisakan 1 halaman.</Hint>}
              </div>
            </>
          }
        />
      )}

      {stage === "processing" && <ToolProcessing label="Menghapus halaman…" />}
      {stage === "done" && result && <ToolDone result={result} onReset={reset} />}
    </ToolFrame>
  );
}
