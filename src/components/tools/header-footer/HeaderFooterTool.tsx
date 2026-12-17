"use client";

import { useState } from "react";
import PageTextPreview from "@/components/tools/PageTextPreview";
import ToolDone from "@/components/tools/ToolDone";
import ToolFrame from "@/components/tools/ToolFrame";
import ToolUploadStage from "@/components/tools/ToolUploadStage";
import ToolWorkspace, { CanvasLabel, choiceClass, Field, Hint, inputClass, RunButton, SidebarTitle, ToolProcessing } from "@/components/tools/ToolWorkspace";
import { FILE_UPLOAD_LIMITS } from "@/constant/file-upload-limit";
import { useToolRun } from "@/hooks/useToolRun";
import { formatFileSize } from "@/lib/format-file-size";
import { addHeaderFooter, fillTokens, MAX_HEADER_CHARS, unsupportedChar, type TextAlign } from "@/lib/pdf-tools/header-footer";
import { loadPdf, PdfToolError } from "@/lib/pdf-tools/load";
import { visualPageSizes } from "@/lib/pdf-tools/page-text";
import { getTool } from "@/lib/tools";
import { cn } from "@/lib/utils";

const tool = getTool("header-footer")!;
const { maxFileSize } = FILE_UPLOAD_LIMITS.HEADER_FOOTER_PDF;

const ALIGNS: { id: TextAlign; label: string }[] = [
  { id: "left", label: "Kiri" },
  { id: "center", label: "Tengah" },
  { id: "right", label: "Kanan" },
];

const SIZES = [
  { pt: 8, label: "Kecil" },
  { pt: 10, label: "Sedang" },
  { pt: 12, label: "Besar" },
];

function TextRow({ id, label, value, onChange, align, onAlign, placeholder }: { id: string; label: string; value: string; onChange: (value: string) => void; align: TextAlign; onAlign: (align: TextAlign) => void; placeholder: string }) {
  const bad = unsupportedChar(value);
  return (
    <div>
      <Field id={id} label={label}>
        <input
          id={id}
          type="text"
          value={value}
          maxLength={MAX_HEADER_CHARS}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={bad ? true : undefined}
          aria-describedby={bad ? `${id}-error` : undefined}
          className={cn(inputClass, bad && "border-danger")}
        />
      </Field>
      {bad && (
        <p id={`${id}-error`} className="mt-1 text-[11px] text-danger">
          Huruf &ldquo;{bad}&rdquo; belum didukung. Pakai huruf Latin saja.
        </p>
      )}
      <div role="group" aria-label={`Perataan ${label.toLowerCase()}`} className="mt-1.5 grid grid-cols-3 gap-1.5">
        {ALIGNS.map((item) => (
          <button key={item.id} type="button" aria-pressed={align === item.id} onClick={() => onAlign(item.id)} className={choiceClass(align === item.id)}>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function HeaderFooterTool() {
  const { stage, setStage, result, run, reset } = useToolRun();
  const [file, setFile] = useState<File | null>(null);
  const [sizes, setSizes] = useState<{ width: number; height: number }[]>([]);
  const [loadError, setLoadError] = useState("");
  const [header, setHeader] = useState("");
  const [footer, setFooter] = useState("");
  const [headerAlign, setHeaderAlign] = useState<TextAlign>("left");
  const [footerAlign, setFooterAlign] = useState<TextAlign>("center");
  const [fontSize, setFontSize] = useState(10);
  const [skipFirst, setSkipFirst] = useState(false);
  const [outputName, setOutputName] = useState("");

  function pickFile([picked]: File[]) {
    setFile(picked);
    setSizes([]);
    setLoadError("");
    setOutputName(`${picked.name.replace(/\.pdf$/i, "")}_header-footer`);
    setStage("workspace");
    loadPdf(picked)
      .then((doc) => setSizes(visualPageSizes(doc.getPages())))
      .catch((error) => setLoadError(error instanceof PdfToolError ? error.message : "PDF ini tidak bisa dibaca."));
  }

  const pageCount = sizes.length;
  const previewIndex = skipFirst && pageCount > 1 ? 1 : 0;
  const tooShort = skipFirst && pageCount === 1;
  const hasText = header.trim() !== "" || footer.trim() !== "";
  const invalid = Boolean(unsupportedChar(header) || unsupportedChar(footer));
  const preview = (text: string) => fillTokens(text.replace(/\s+/g, " ").trim(), previewIndex + 1, pageCount);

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
              {!loadError && (
                <PageTextPreview
                  file={file}
                  pageIndex={previewIndex}
                  size={sizes[previewIndex]}
                  texts={[
                    { position: `top-${headerAlign}`, text: preview(header), fontSize },
                    { position: `bottom-${footerAlign}`, text: preview(footer), fontSize },
                  ]}
                />
              )}
              <p className="mt-3 text-center text-[11px] text-ink-3">{skipFirst ? "Halaman pertama dibiarkan tanpa header dan footer." : "Header dan footer dipasang di semua halaman."}</p>
            </>
          }
          sidebar={
            <>
              <SidebarTitle>Pengaturan Teks</SidebarTitle>
              <form
                className="space-y-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (pageCount && hasText && !invalid && !tooShort) {
                    run(() => addHeaderFooter(file, { header, footer, headerAlign, footerAlign, fontSize, skipFirst }), { baseName: outputName, summary: () => "Header dan footer sudah ditambahkan." });
                  }
                }}
              >
                <TextRow id="hf-header" label="Header" value={header} onChange={setHeader} align={headerAlign} onAlign={setHeaderAlign} placeholder="Misalnya nama instansi" />
                <TextRow id="hf-footer" label="Footer" value={footer} onChange={setFooter} align={footerAlign} onAlign={setFooterAlign} placeholder="Misalnya Rahasia · {hal}/{total}" />
                <p className="text-[11px] leading-relaxed text-ink-2">
                  Tulis <code className="rounded bg-subtle px-1 font-mono">{"{hal}"}</code> untuk nomor halaman dan <code className="rounded bg-subtle px-1 font-mono">{"{total}"}</code> untuk jumlah halaman.
                </p>

                <fieldset>
                  <legend className="mb-1.5 text-xs font-medium text-ink-2">Ukuran Teks</legend>
                  <div className="grid grid-cols-3 gap-1.5">
                    {SIZES.map((item) => (
                      <button key={item.pt} type="button" aria-pressed={fontSize === item.pt} onClick={() => setFontSize(item.pt)} className={choiceClass(fontSize === item.pt)}>
                        {item.label}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-xs text-ink-2 sm:min-h-0">
                  <input type="checkbox" checked={skipFirst} onChange={(event) => setSkipFirst(event.target.checked)} className="size-4 cursor-pointer accent-brand-ink" />
                  Lewati halaman pertama (sampul)
                </label>
                {tooShort && <p className="-mt-2 text-[11px] text-danger">PDF ini hanya 1 halaman, jadi tidak ada yang diberi header atau footer.</p>}

                <Field id="hf-name" label="Nama File Hasil">
                  <input id="hf-name" type="text" value={outputName} onChange={(event) => setOutputName(event.target.value)} className={inputClass} />
                </Field>

                <RunButton type="submit" disabled={!pageCount || !hasText || invalid || tooShort}>
                  Tambahkan Header &amp; Footer
                </RunButton>
                {!hasText && <Hint>Isi header, footer, atau keduanya.</Hint>}
              </form>
            </>
          }
        />
      )}

      {stage === "processing" && <ToolProcessing label="Menambahkan header dan footer…" />}
      {stage === "done" && result && <ToolDone result={result} onReset={reset} />}
    </ToolFrame>
  );
}
