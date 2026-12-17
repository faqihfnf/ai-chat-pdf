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
import { flattenPdf, inspectForm } from "@/lib/pdf-tools/flatten";
import { PdfToolError } from "@/lib/pdf-tools/load";
import { getTool } from "@/lib/tools";

const tool = getTool("flatten")!;
const { maxFileSize } = FILE_UPLOAD_LIMITS.FLATTEN_PDF;

type Check = { state: "checking" } | { state: "ready"; fieldCount: number; pageCount: number } | { state: "empty"; pageCount: number } | { state: "error"; message: string };

export default function FlattenTool() {
  const { stage, setStage, result, run, reset } = useToolRun();
  const [file, setFile] = useState<File | null>(null);
  const [check, setCheck] = useState<Check>({ state: "checking" });
  const [outputName, setOutputName] = useState("");

  function pickFile([picked]: File[]) {
    setFile(picked);
    setCheck({ state: "checking" });
    setOutputName(`${picked.name.replace(/\.pdf$/i, "")}_final`);
    setStage("workspace");
    inspectForm(picked)
      .then(({ fieldCount, pageCount }) => setCheck(fieldCount ? { state: "ready", fieldCount, pageCount } : { state: "empty", pageCount }))
      .catch((error) => setCheck({ state: "error", message: error instanceof PdfToolError ? error.message : "File ini tidak bisa dibaca." }));
  }

  const status: FileStatus =
    check.state === "checking"
      ? { tone: "loading", title: "Mencari kolom formulir…", text: "Menghitung kolom isian di PDF ini." }
      : check.state === "ready"
        ? { tone: "ready", title: `${check.fieldCount} kolom formulir ditemukan`, text: "Setelah dikunci, isinya menjadi bagian halaman dan tidak bisa diubah lagi lewat kolom isian." }
        : check.state === "empty"
          ? { tone: "info", title: "Tidak ada kolom formulir", text: "PDF ini tidak punya kolom isian, jadi tidak ada yang perlu dikunci. Pilih file lain." }
          : { tone: "error", title: "File tidak bisa dibaca", text: check.message };

  return (
    <ToolFrame tool={tool}>
      {stage === "upload" && (
        <ToolUploadStage tool={tool} heading="Seret PDF formulir ke sini" sub={`Satu file, maksimal ${formatFileSize(maxFileSize)}`} maxSize={maxFileSize} onFiles={pickFile} />
      )}

      {stage === "workspace" && file && (
        <ToolWorkspace
          heading={file.name}
          sub={formatFileSize(file.size)}
          onReset={reset}
          canvas={
            <>
              <div className="mb-4">
                <CanvasLabel>Status Formulir</CanvasLabel>
              </div>
              <FileStatusCard file={file} pageCount={"pageCount" in check ? check.pageCount : undefined} status={status}>
                <ul className="space-y-2 rounded-xl border border-line p-4 text-xs leading-relaxed text-ink-2">
                  <li>Cocok untuk formulir yang sudah diisi dan siap dikirim, supaya penerima tidak mengubah isinya tanpa sengaja.</li>
                  <li>Kotak centang, pilihan, dan daftar pilihan ikut dikunci sesuai pilihan terakhir.</li>
                  <li>Kolom yang isinya tidak bisa digambar ulang (misalnya huruf di luar alfabet Latin) dibiarkan tetap bisa diisi. Jumlahnya disebut setelah selesai.</li>
                </ul>
              </FileStatusCard>
            </>
          }
          sidebar={
            <>
              <SidebarTitle>Kunci Isian</SidebarTitle>
              <form
                className="space-y-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (check.state === "ready") run(() => flattenPdf(file), { baseName: outputName, summary: (output) => output.message ?? "Isian formulir sudah dikunci." });
                }}
              >
                <Field id="flatten-name" label="Nama File Hasil">
                  <input id="flatten-name" type="text" value={outputName} onChange={(event) => setOutputName(event.target.value)} className={inputClass} />
                </Field>
                <RunButton disabled={check.state !== "ready"} type="submit">
                  Kunci Isian Formulir
                </RunButton>
                <p className="text-center text-[11px] text-ink-3">Simpan juga file aslinya kalau formulirnya masih perlu diubah nanti.</p>
              </form>
            </>
          }
        />
      )}

      {stage === "processing" && <ToolProcessing label="Mengunci isian formulir…" />}
      {stage === "done" && result && <ToolDone result={result} onReset={reset} />}
    </ToolFrame>
  );
}
