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
import { inspectLock, unlockPdf, type LockState } from "@/lib/pdf-tools/security";
import { getTool } from "@/lib/tools";

const tool = getTool("unlock")!;
const { maxFileSize } = FILE_UPLOAD_LIMITS.UNLOCK_PDF;

type Check = { state: "checking" } | { state: LockState; pageCount?: number } | { state: "error"; message: string };

const STATUS: Record<Check["state"], (check: Check) => FileStatus> = {
  checking: () => ({ tone: "loading", title: "Memeriksa file…", text: "Melihat jenis kunci di PDF ini." }),
  password: () => ({ tone: "locked", title: "Perlu kata sandi untuk dibuka", text: "Masukkan kata sandinya. Hasilnya PDF yang sama, tanpa kata sandi." }),
  restricted: () => ({
    tone: "locked",
    title: "Ada batasan pemilik",
    text: "PDF ini bisa dibuka tanpa kata sandi, tapi pembuatnya membatasi cetak, salin, atau edit. Batasan itu bisa dilepas tanpa kata sandi.",
  }),
  none: () => ({ tone: "unlocked", title: "File ini tidak dikunci", text: "Tidak ada kata sandi atau batasan yang perlu dibuka." }),
  error: (check) => ({ tone: "error", title: "File tidak bisa dibaca", text: check.state === "error" ? check.message : "" }),
};

export default function UnlockTool() {
  const { stage, setStage, result, run, reset } = useToolRun();
  const [file, setFile] = useState<File | null>(null);
  const [check, setCheck] = useState<Check>({ state: "checking" });
  const [password, setPassword] = useState("");
  const [outputName, setOutputName] = useState("");

  function pickFile([picked]: File[]) {
    setFile(picked);
    setCheck({ state: "checking" });
    setPassword("");
    setOutputName(`${picked.name.replace(/\.pdf$/i, "")}_terbuka`);
    setStage("workspace");
    inspectLock(picked)
      .then(setCheck)
      .catch((error) => setCheck({ state: "error", message: error instanceof PdfToolError ? error.message : "File ini tidak bisa dibaca." }));
  }

  const needsPassword = check.state === "password";
  const canRun = check.state === "restricted" || (needsPassword && password.length > 0);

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
              <FileStatusCard file={file} pageCount={"pageCount" in check ? check.pageCount : undefined} status={STATUS[check.state](check)}>
                {check.state === "none" && (
                  <Link href="/tools/protect" className="inline-flex h-11 items-center rounded-lg border border-line px-4 text-sm font-semibold text-ink transition-colors hover:border-brand-ink sm:h-10">
                    Kunci dengan Protect PDF
                  </Link>
                )}
                <p className="rounded-xl border border-line p-4 text-xs leading-relaxed text-ink-2">
                  Dibuka langsung di browser-mu. Kata sandi dan file tidak dikirim ke server. Pakai hanya untuk PDF milikmu atau yang kamu punya izin untuk membukanya.
                </p>
              </FileStatusCard>
            </>
          }
          sidebar={
            <>
              <SidebarTitle>Buka Kunci</SidebarTitle>
              <form
                className="space-y-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!canRun) return;
                  // Owner-only restrictions open with an empty user password.
                  const used = needsPassword ? password : "";
                  run(() => unlockPdf(file, used), { baseName: outputName, summary: () => "Kunci sudah dilepas. File hasil bisa dibuka tanpa kata sandi." });
                }}
              >
                {needsPassword && <PasswordField id="unlock-password" label="Kata Sandi PDF" value={password} onChange={setPassword} autoComplete="off" hint="Huruf besar dan kecil dibedakan." />}
                <Field id="unlock-name" label="Nama File Hasil">
                  <input id="unlock-name" type="text" value={outputName} onChange={(event) => setOutputName(event.target.value)} className={inputClass} />
                </Field>
                <RunButton disabled={!canRun} type="submit">
                  {check.state === "restricted" ? "Lepas Batasan" : "Buka Kunci PDF"}
                </RunButton>
                {needsPassword && !password && <Hint>Masukkan kata sandi PDF.</Hint>}
              </form>
            </>
          }
        />
      )}

      {stage === "processing" && <ToolProcessing label="Membuka kunci PDF…" />}
      {stage === "done" && result && <ToolDone result={result} onReset={reset} />}
    </ToolFrame>
  );
}
