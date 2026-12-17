"use client";

import { useState } from "react";
import FileStatusCard, { type FileStatus } from "@/components/tools/FileStatusCard";
import ToolDone from "@/components/tools/ToolDone";
import ToolFrame from "@/components/tools/ToolFrame";
import ToolUploadStage from "@/components/tools/ToolUploadStage";
import ToolWorkspace, { CanvasLabel, Field, inputClass, RunButton, SidebarTitle, ToolProcessing } from "@/components/tools/ToolWorkspace";
import { FILE_UPLOAD_LIMITS } from "@/constant/file-upload-limit";
import { useToolRun } from "@/hooks/useToolRun";
import { formatFileSize } from "@/lib/format-file-size";
import { PdfToolError } from "@/lib/pdf-tools/load";
import { METADATA_LABELS, readMetadata, writeMetadata, type MetadataFields, type PdfMetadata } from "@/lib/pdf-tools/metadata";
import { getTool } from "@/lib/tools";

const tool = getTool("metadata")!;
const { maxFileSize } = FILE_UPLOAD_LIMITS.METADATA_PDF;

const EMPTY: MetadataFields = { title: "", author: "", subject: "", keywords: "" };
const FIELDS = Object.keys(METADATA_LABELS) as (keyof MetadataFields)[];
const PLACEHOLDERS: Record<keyof MetadataFields, string> = {
  title: "Judul dokumen",
  author: "Nama penulis",
  subject: "Topik singkat",
  keywords: "Pisahkan dengan koma",
};

type Check = { state: "reading" } | { state: "ready"; meta: PdfMetadata } | { state: "error"; message: string };

const formatDate = (date?: Date) => (date ? date.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : undefined);

export default function MetadataTool() {
  const { stage, setStage, result, run, reset } = useToolRun();
  const [file, setFile] = useState<File | null>(null);
  const [check, setCheck] = useState<Check>({ state: "reading" });
  const [fields, setFields] = useState<MetadataFields>(EMPTY);
  const [clearApp, setClearApp] = useState(false);
  const [outputName, setOutputName] = useState("");

  function pickFile([picked]: File[]) {
    setFile(picked);
    setCheck({ state: "reading" });
    setFields(EMPTY);
    setClearApp(false);
    setOutputName(picked.name.replace(/\.pdf$/i, ""));
    setStage("workspace");
    readMetadata(picked)
      .then((meta) => {
        setCheck({ state: "ready", meta });
        setFields({ title: meta.title, author: meta.author, subject: meta.subject, keywords: meta.keywords });
      })
      .catch((error) => setCheck({ state: "error", message: error instanceof PdfToolError ? error.message : "File ini tidak bisa dibaca." }));
  }

  const status: FileStatus | undefined =
    check.state === "reading"
      ? { tone: "loading", title: "Membaca metadata…", text: "Mengambil judul, penulis, dan info lain yang tersimpan di file." }
      : check.state === "error"
        ? { tone: "error", title: "File tidak bisa dibaca", text: check.message }
        : undefined;

  const current = check.state === "ready" ? check.meta : null;
  const rows: { label: string; value?: string }[] = current
    ? [
        ...FIELDS.map((key) => ({ label: METADATA_LABELS[key], value: current[key] || undefined })),
        { label: "Aplikasi Pembuat", value: current.creator },
        { label: "Producer", value: current.producer },
        { label: "Dibuat", value: formatDate(current.created) },
        { label: "Terakhir Diubah", value: formatDate(current.modified) },
      ]
    : [];

  return (
    <ToolFrame tool={tool}>
      {stage === "upload" && (
        <ToolUploadStage tool={tool} heading="Seret file PDF ke sini" sub={`Satu file, maksimal ${formatFileSize(maxFileSize)}`} maxSize={maxFileSize} onFiles={pickFile} />
      )}

      {stage === "workspace" && file && (
        <ToolWorkspace
          heading={file.name}
          sub={formatFileSize(file.size)}
          onReset={reset}
          canvas={
            <>
              <div className="mb-4">
                <CanvasLabel>Metadata Saat Ini</CanvasLabel>
              </div>
              <FileStatusCard file={file} pageCount={current?.pageCount} status={status}>
                {current && (
                  <dl className="divide-y divide-line rounded-xl border border-line">
                    {rows.map((row) => (
                      <div key={row.label} className="grid grid-cols-[minmax(7rem,auto)_1fr] gap-3 px-4 py-2.5 text-sm">
                        <dt className="text-ink-2">{row.label}</dt>
                        <dd className={row.value ? "break-words text-ink" : "text-ink-3"}>{row.value ?? "Kosong"}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {current && <p className="text-xs leading-relaxed text-ink-2">Metadata tampil di Properti Dokumen pada pembaca PDF dan kadang di hasil pencarian. Isi halaman tidak berubah.</p>}
              </FileStatusCard>
            </>
          }
          sidebar={
            <>
              <SidebarTitle>Ubah Metadata</SidebarTitle>
              <form
                className="space-y-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (current) run(() => writeMetadata(file, fields, { clearApp }), { baseName: outputName, summary: () => "Metadata PDF sudah diperbarui." });
                }}
              >
                {FIELDS.map((key) => (
                  <Field key={key} id={`meta-${key}`} label={METADATA_LABELS[key]}>
                    <input
                      id={`meta-${key}`}
                      type="text"
                      value={fields[key]}
                      placeholder={PLACEHOLDERS[key]}
                      disabled={!current}
                      onChange={(event) => setFields((previous) => ({ ...previous, [key]: event.target.value }))}
                      className={inputClass}
                    />
                  </Field>
                ))}
                <label className="flex min-h-11 cursor-pointer items-start gap-2.5 text-xs text-ink-2 sm:min-h-0">
                  <input type="checkbox" checked={clearApp} disabled={!current} onChange={(event) => setClearApp(event.target.checked)} className="mt-px size-4 cursor-pointer accent-brand-ink" />
                  <span>Hapus nama aplikasi pembuat (Aplikasi Pembuat dan Producer)</span>
                </label>
                <Field id="meta-name" label="Nama File Hasil">
                  <input id="meta-name" type="text" value={outputName} onChange={(event) => setOutputName(event.target.value)} className={inputClass} />
                </Field>
                <RunButton disabled={!current} type="submit">
                  Simpan Metadata
                </RunButton>
                <p className="text-center text-[11px] text-ink-3">Kolom yang dikosongkan akan dihapus dari file.</p>
              </form>
            </>
          }
        />
      )}

      {stage === "processing" && <ToolProcessing label="Menyimpan metadata…" />}
      {stage === "done" && result && <ToolDone result={result} onReset={reset} />}
    </ToolFrame>
  );
}
