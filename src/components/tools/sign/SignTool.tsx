"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import ToolDone from "@/components/tools/ToolDone";
import ToolFrame from "@/components/tools/ToolFrame";
import ToolUploadStage from "@/components/tools/ToolUploadStage";
import ToolWorkspace, { CanvasLabel, Field, Hint, inputClass, RunButton, SidebarTitle, ToolProcessing } from "@/components/tools/ToolWorkspace";
import { FILE_UPLOAD_LIMITS } from "@/constant/file-upload-limit";
import { useToolRun } from "@/hooks/useToolRun";
import { formatFileSize } from "@/lib/format-file-size";
import { loadPdf, PdfToolError } from "@/lib/pdf-tools/load";
import { visualPageSizes } from "@/lib/pdf-tools/page-text";
import { MAX_PLACEMENTS, signPdf } from "@/lib/pdf-tools/sign";
import { getTool } from "@/lib/tools";
import SignaturePad, { type Signature } from "./SignaturePad";
import SignStage, { fitPlacement, type Placement } from "./SignStage";

const tool = getTool("sign")!;
const { maxFileSize } = FILE_UPLOAD_LIMITS.SIGN_PDF;

// Where a new copy lands: lower right, where signatures usually go.
const DEFAULT_SPOT = { x: 0.58, y: 0.78, width: 0.3 };

const pageButton = "flex size-11 items-center justify-center rounded-lg border border-line text-ink-2 transition-colors hover:border-brand-ink hover:text-ink disabled:opacity-40 sm:size-9";
const secondaryButton = "inline-flex h-11 w-full items-center justify-center rounded-xl border border-line text-sm font-semibold text-ink transition-colors hover:border-brand-ink disabled:opacity-40 sm:h-10";

export default function SignTool() {
  const { stage, setStage, result, run, reset } = useToolRun();
  const [file, setFile] = useState<File | null>(null);
  const [sizes, setSizes] = useState<{ width: number; height: number }[]>([]);
  const [loadError, setLoadError] = useState("");
  const [page, setPage] = useState(0);
  const [signature, setSignature] = useState<Signature | null>(null);
  const [editing, setEditing] = useState(true);
  const [placements, setPlacements] = useState<Placement[]>([]);
  const [outputName, setOutputName] = useState("");
  const nextId = useRef(1);

  function pickFile([picked]: File[]) {
    setFile(picked);
    setSizes([]);
    setLoadError("");
    setPage(0);
    setPlacements([]);
    setOutputName(`${picked.name.replace(/\.pdf$/i, "")}_ditandatangani`);
    setStage("workspace");
    loadPdf(picked)
      .then((doc) => setSizes(visualPageSizes(doc.getPages())))
      .catch((error) => setLoadError(error instanceof PdfToolError ? error.message : "PDF ini tidak bisa dibaca."));
  }

  function applySignature(next: Signature) {
    setSignature(next);
    setEditing(false);
    // A new signature can have another shape; keep every copy on its page.
    setPlacements((current) => current.map((placement) => fitPlacement(placement, next, sizes[placement.page])));
  }

  function addToPage() {
    if (!signature || !sizes[page]) return;
    const placement = fitPlacement({ id: nextId.current++, page, ...DEFAULT_SPOT }, signature, sizes[page]);
    setPlacements((current) => [...current, placement]);
  }

  const update = (next: Placement) => setPlacements((current) => current.map((placement) => (placement.id === next.id ? next : placement)));
  const remove = (id: number) => setPlacements((current) => current.filter((placement) => placement.id !== id));

  const pageCount = sizes.length;
  const tooMany = placements.length >= MAX_PLACEMENTS;
  const byPage = [...new Set(placements.map((placement) => placement.page))].sort((a, b) => a - b);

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
                  <label htmlFor="sign-page" className="sr-only">
                    Pilih halaman
                  </label>
                  <select id="sign-page" value={page} onChange={(event) => setPage(Number(event.target.value))} disabled={!pageCount} className="h-11 rounded-lg border border-line bg-canvas px-2 font-mono text-xs text-ink sm:h-9">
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
                <SignStage file={file} page={page} size={sizes[page]} signature={signature} placements={placements} onChange={update} onRemove={remove} />
              )}
              <p className="mt-3 text-center text-[11px] leading-relaxed text-ink-3">
                {signature
                  ? "Seret tanda tangan untuk memindahkan, tarik sudut kanan bawahnya untuk mengubah ukuran. Dengan keyboard: Tab ke tanda tangan, lalu panah, plus, minus, atau Delete."
                  : "Buat tanda tanganmu di panel samping, lalu tempel di halaman ini."}
              </p>
            </>
          }
          sidebar={
            <>
              <SidebarTitle>Tanda Tangan</SidebarTitle>
              <div className="space-y-4">
                {signature && !editing ? (
                  <div className="flex items-center gap-3 rounded-xl border border-line bg-white p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a local data URL, nothing to optimise */}
                    <img src={signature.preview} alt="Tanda tangan yang dipakai" width={signature.width} height={signature.height} className="h-12 w-auto max-w-[60%] object-contain" />
                    <button type="button" onClick={() => setEditing(true)} className="ml-auto h-11 rounded-lg px-2 text-xs font-semibold text-brand-ink hover:underline sm:h-8">
                      Ganti
                    </button>
                  </div>
                ) : (
                  <>
                    <SignaturePad onUse={applySignature} />
                    {signature && (
                      <button type="button" onClick={() => setEditing(false)} className="h-11 w-full text-xs font-medium text-ink-2 hover:text-ink sm:h-8">
                        Batal, pakai tanda tangan sebelumnya
                      </button>
                    )}
                  </>
                )}

                {signature && !editing && (
                  <>
                    <button type="button" onClick={addToPage} disabled={!sizes[page] || tooMany} className={secondaryButton}>
                      Tempel di Halaman {page + 1}
                    </button>
                    {tooMany && <Hint>Maksimal {MAX_PLACEMENTS} tanda tangan sekali proses.</Hint>}

                    {placements.length > 0 && (
                      <div>
                        <p className="mb-1.5 text-xs font-medium text-ink-2">Sudah ditempel ({placements.length})</p>
                        <ul className="divide-y divide-line rounded-lg border border-line">
                          {byPage.map((index) => {
                            const copies = placements.filter((placement) => placement.page === index);
                            return (
                              <li key={index} className="flex items-center gap-2 px-3 py-1">
                                <button type="button" onClick={() => setPage(index)} className="h-11 flex-1 text-left text-xs text-ink hover:text-brand-ink sm:h-8">
                                  Halaman {index + 1}
                                  {copies.length > 1 ? ` (${copies.length}×)` : ""}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPlacements((current) => current.filter((placement) => placement.page !== index))}
                                  aria-label={`Hapus tanda tangan di halaman ${index + 1}`}
                                  className="flex size-11 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-danger-soft hover:text-danger sm:size-8"
                                >
                                  <Trash2 className="size-3.5" aria-hidden="true" />
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}

                    <Field id="sign-output" label="Nama File Hasil">
                      <input id="sign-output" type="text" value={outputName} onChange={(event) => setOutputName(event.target.value)} className={inputClass} />
                    </Field>

                    <RunButton
                      disabled={placements.length === 0}
                      onClick={() => run(() => signPdf(file, signature, placements), { baseName: outputName, summary: () => "PDF sudah ditandatangani." })}
                    >
                      Tanda Tangani PDF
                    </RunButton>
                    {placements.length === 0 && <Hint>Tempel tanda tangan di minimal 1 halaman.</Hint>}
                  </>
                )}

                <p className="text-[11px] leading-relaxed text-ink-3">
                  Ini tanda tangan berupa gambar, dibuat dan ditempel di browser-mu. Bukan tanda tangan digital bersertifikat, jadi untuk dokumen yang mewajibkan tanda tangan elektronik tersertifikasi, pakai layanan resmi.
                </p>
              </div>
            </>
          }
        />
      )}

      {stage === "processing" && <ToolProcessing label="Menempel tanda tangan…" />}
      {stage === "done" && result && <ToolDone result={result} onReset={reset} />}
    </ToolFrame>
  );
}
