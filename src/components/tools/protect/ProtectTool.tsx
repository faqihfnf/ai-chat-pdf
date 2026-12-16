"use client";

import { useState } from "react";
import Link from "next/link";
import FileStatusCard, { type FileStatus } from "@/components/tools/FileStatusCard";
import PasswordField from "@/components/tools/PasswordField";
import ToolDone from "@/components/tools/ToolDone";
import ToolFrame from "@/components/tools/ToolFrame";
import ToolUploadStage from "@/components/tools/ToolUploadStage";
import ToolWorkspace, { CanvasLabel, Field, Hint, inputClass, RunButton, SidebarTitle, ToolProcessing } from "@/components/tools/ToolWorkspace";
import { FILE_UPLOAD_LIMITS } from "@/constant/file-upload-limit";
import { useToolRun } from "@/hooks/useToolRun";
import { formatFileSize } from "@/lib/format-file-size";
import { PdfToolError } from "@/lib/pdf-tools/load";
import { inspectLock, MIN_PASSWORD_LENGTH, protectPdf } from "@/lib/pdf-tools/security";
import { getTool } from "@/lib/tools";

const tool = getTool("protect")!;
const { maxFileSize } = FILE_UPLOAD_LIMITS.PROTECT_PDF;

type Check = { state: "checking" } | { state: "ready"; pageCount?: number } | { state: "locked"; pageCount?: number } | { state: "error"; message: string };

export default function ProtectTool() {
  const { stage, setStage, result, run, reset } = useToolRun();
  const [file, setFile] = useState<File | null>(null);
  const [check, setCheck] = useState<Check>({ state: "checking" });
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [outputName, setOutputName] = useState("");

  function pickFile([picked]: File[]) {
    setFile(picked);
    setCheck({ state: "checking" });
    setPassword("");
    setConfirm("");
    setOutputName(`${picked.name.replace(/\.pdf$/i, "")}_dikunci`);
    setStage("workspace");
    inspectLock(picked)
      .then(({ state, pageCount }) => setCheck(state === "none" ? { state: "ready", pageCount } : { state: "locked", pageCount }))
      .catch((error) => setCheck({ state: "error", message: error instanceof PdfToolError ? error.message : "File ini tidak bisa dibaca." }));
  }

  const tooShort = password.length > 0 && password.length < MIN_PASSWORD_LENGTH;
  const mismatch = confirm.length > 0 && confirm !== password;
  const canRun = check.state === "ready" && password.length >= MIN_PASSWORD_LENGTH && confirm === password;

  const status: FileStatus =
    check.state === "checking"
      ? { tone: "loading", title: "Memeriksa file…", text: "Melihat apakah PDF ini sudah dikunci." }
      : check.state === "ready"
        ? { tone: "unlocked", title: "Belum dikunci", text: "Siap diberi kata sandi. Setelah dikunci, PDF hanya bisa dibuka dengan kata sandi ini." }
        : check.state === "locked"
          ? { tone: "locked", title: "File ini sudah dikunci", text: "Buka kuncinya dulu dengan Unlock PDF, lalu kunci lagi dengan kata sandi baru." }
          : { tone: "error", title: "File tidak bisa dibaca", text: check.message };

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
                <CanvasLabel>Status File</CanvasLabel>
              </div>
              <FileStatusCard file={file} pageCount={"pageCount" in check ? check.pageCount : undefined} status={status}>
                {check.state === "locked" && (
                  <Link href="/tools/unlock" className="inline-flex h-11 items-center rounded-lg border border-line px-4 text-sm font-semibold text-ink transition-colors hover:border-brand-ink sm:h-10">
                    Buka di Unlock PDF
                  </Link>
                )}
                <ul className="space-y-2 rounded-xl border border-line p-4 text-xs leading-relaxed text-ink-2">
                  <li>Dikunci dengan enkripsi AES-256, langsung di browser-mu. Kata sandi dan file tidak dikirim ke server.</li>
                  <li>Kami tidak menyimpan kata sandimu, jadi tidak ada cara memulihkannya. Simpan di tempat yang aman.</li>
                  <li>Siapa pun yang tahu kata sandinya bisa membuka, mencetak, dan menyalin isi PDF.</li>
                </ul>
              </FileStatusCard>
            </>
          }
          sidebar={
            <>
              <SidebarTitle>Atur Kata Sandi</SidebarTitle>
              <form
                className="space-y-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (canRun) run(() => protectPdf(file, password), { baseName: outputName, summary: () => "PDF sudah dikunci. Coba buka hasilnya dengan kata sandimu sebelum menghapus file asli." });
                }}
              >
                <PasswordField
                  id="protect-password"
                  label="Kata Sandi"
                  value={password}
                  onChange={setPassword}
                  autoComplete="new-password"
                  invalid={tooShort}
                  hint={tooShort ? `Minimal ${MIN_PASSWORD_LENGTH} karakter.` : `Minimal ${MIN_PASSWORD_LENGTH} karakter. Huruf besar dan kecil dibedakan.`}
                />
                <PasswordField
                  id="protect-confirm"
                  label="Ulangi Kata Sandi"
                  value={confirm}
                  onChange={setConfirm}
                  autoComplete="new-password"
                  invalid={mismatch}
                  hint={mismatch ? "Belum sama dengan kata sandi di atas." : undefined}
                />
                <Field id="protect-name" label="Nama File Hasil">
                  <input id="protect-name" type="text" value={outputName} onChange={(event) => setOutputName(event.target.value)} className={inputClass} />
                </Field>
                <RunButton disabled={!canRun} type="submit">
                  Kunci PDF
                </RunButton>
                {check.state === "ready" && !canRun && <Hint>Isi kata sandi dan ulangi dengan sama persis.</Hint>}
              </form>
            </>
          }
        />
      )}

      {stage === "processing" && <ToolProcessing label="Mengunci PDF…" />}
      {stage === "done" && result && <ToolDone result={result} onReset={reset} />}
    </ToolFrame>
  );
}
