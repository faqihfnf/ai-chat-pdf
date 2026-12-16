"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader, LogIn } from "lucide-react";
import ToolDone from "@/components/tools/ToolDone";
import ToolFrame from "@/components/tools/ToolFrame";
import ToolUploadStage from "@/components/tools/ToolUploadStage";
import ToolWorkspace, { Field, inputClass, RunButton, SidebarTitle, ToolProcessing } from "@/components/tools/ToolWorkspace";
import { FILE_UPLOAD_LIMITS } from "@/constant/file-upload-limit";
import { useToolRun } from "@/hooks/useToolRun";
import { authClient } from "@/lib/auth-client";
import { formatFileSize } from "@/lib/format-file-size";
import { compressPdf, type CompressionLevel } from "@/lib/pdf-tools/compress";
import { getTool } from "@/lib/tools";
import { MAX_COMPRESS_PER_DAY } from "@/lib/upload-limits";
import { cn } from "@/lib/utils";

const tool = getTool("compress")!;
const { maxFileSize } = FILE_UPLOAD_LIMITS.COMPRESS_PDF;
const SIGN_IN_URL = "/sign-in?callbackURL=%2Ftools%2Fcompress";

// iLovePDF's three levels. No size estimates: the real result is only known after the run.
const LEVELS: { id: CompressionLevel; label: string; desc: string }[] = [
  { id: "low", label: "Ringan", desc: "Kualitas hampir sama dengan aslinya, pengurangan ukuran paling sedikit." },
  { id: "recommended", label: "Disarankan", desc: "Seimbang antara ukuran dan kualitas. Cocok untuk kebanyakan dokumen." },
  { id: "extreme", label: "Maksimal", desc: "File sekecil mungkin. Gambar di dalam PDF bisa terlihat lebih buram." },
];

function SizeBar({ label, size, max, tone }: { label: string; size: number; max: number; tone: "before" | "after" }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs">
        <span className="text-ink-2">{label}</span>
        <span className="font-mono font-semibold text-ink">{formatFileSize(size)}</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-subtle">
        <div className={cn("h-full rounded-full", tone === "before" ? "bg-ink-3" : "bg-success")} style={{ width: `${Math.max((size / max) * 100, 2)}%` }} />
      </div>
    </div>
  );
}

export default function CompressTool() {
  const { data: session, isPending } = authClient.useSession();
  const { stage, setStage, result, run, reset } = useToolRun();
  const [file, setFile] = useState<File | null>(null);
  const [level, setLevel] = useState<CompressionLevel>("recommended");
  const [outputName, setOutputName] = useState("");
  const [sizes, setSizes] = useState<{ before: number; after: number } | null>(null);

  function pickFile([picked]: File[]) {
    setFile(picked);
    setSizes(null);
    setOutputName(`${picked.name.replace(/\.pdf$/i, "")}_compressed`);
    setStage("workspace");
  }

  function compress(target: File) {
    run(
      async () => {
        const output = await compressPdf(target, level);
        setSizes({ before: output.originalSize, after: output.compressedSize });
        return output;
      },
      { baseName: outputName, summary: () => "PDF selesai dikompres." }
    );
  }

  if (isPending) {
    return (
      <ToolFrame tool={tool}>
        <p role="status" className="flex items-center justify-center gap-2 py-20 text-sm text-ink-2">
          <Loader className="size-4 animate-spin" aria-hidden="true" /> Memeriksa status masuk…
        </p>
      </ToolFrame>
    );
  }

  if (!session) {
    return (
      <ToolFrame tool={tool}>
        <div className="mx-auto max-w-md py-12 text-center">
          <div aria-hidden="true" className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl border border-brand-line bg-brand-soft text-brand-ink">
            <tool.icon className="size-5" />
          </div>
          <h1 className="mb-2 text-2xl font-extrabold text-ink">Compress PDF perlu masuk</h1>
          <p className="mb-6 text-sm leading-relaxed text-ink-2">
            Kompresi dijalankan di server lewat iLovePDF, jadi butuh akun. Gratis, maksimal {MAX_COMPRESS_PER_DAY} file per hari, dan file dihapus dari server kami dalam 24 jam.
          </p>
          <Link href={SIGN_IN_URL} className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover">
            <LogIn className="size-4" aria-hidden="true" />
            Masuk untuk Compress
          </Link>
          <p className="mt-4 text-xs text-ink-3">
            Tools lain bisa dipakai tanpa masuk.{" "}
            <Link href="/tools" className="font-medium text-brand-ink underline-offset-2 hover:underline">
              Lihat semua tools
            </Link>
          </p>
        </div>
      </ToolFrame>
    );
  }

  const saved = sizes ? sizes.before - sizes.after : 0;

  return (
    <ToolFrame tool={tool}>
      {stage === "upload" && (
        <ToolUploadStage tool={tool} heading="Seret file PDF ke sini" sub={`Satu file, maksimal ${formatFileSize(maxFileSize)}`} maxSize={maxFileSize} onFiles={pickFile} />
      )}

      {stage === "workspace" && file && (
        <ToolWorkspace
          heading={file.name}
          sub={`Ukuran asli ${formatFileSize(file.size)}`}
          onReset={reset}
          canvas={
            <fieldset>
              <legend className="mb-3 font-mono text-[11px] tracking-wider text-ink-3 uppercase">Tingkat Kompresi</legend>
              <div className="space-y-2.5">
                {LEVELS.map((item) => (
                  <label
                    key={item.id}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                      level === item.id ? "border-brand-ink bg-brand-soft" : "border-line bg-canvas hover:border-line-strong"
                    )}
                  >
                    <input type="radio" name="level" value={item.id} checked={level === item.id} onChange={() => setLevel(item.id)} className="mt-0.5 size-4 accent-brand-ink" />
                    <span>
                      <span className={cn("block text-sm font-bold", level === item.id ? "text-brand-ink" : "text-ink")}>{item.label}</span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-ink-2">{item.desc}</span>
                    </span>
                  </label>
                ))}
              </div>
              <p className="mt-4 text-xs text-ink-3">Ukuran akhir baru diketahui setelah diproses. PDF yang isinya kebanyakan teks biasanya tidak banyak berkurang.</p>
            </fieldset>
          }
          sidebar={
            <>
              <SidebarTitle>Pengaturan</SidebarTitle>
              <div className="space-y-4">
                <Field id="compress-name" label="Nama File Hasil">
                  <input id="compress-name" type="text" value={outputName} onChange={(event) => setOutputName(event.target.value)} className={inputClass} />
                </Field>
                <RunButton onClick={() => compress(file)}>Kompres PDF</RunButton>
                <p className="text-center text-[11px] leading-relaxed text-ink-3">Memakai 1 dari {MAX_COMPRESS_PER_DAY} jatah kompresi harianmu.</p>
              </div>
            </>
          }
        />
      )}

      {stage === "processing" && <ToolProcessing label="Mengompres PDF…" />}
      {stage === "done" && result && (
        <ToolDone result={result} onReset={reset}>
          {sizes && (
            <div className="mb-5 space-y-3 rounded-xl border border-line bg-canvas p-4 text-left">
              <SizeBar label="Sebelum" size={sizes.before} max={Math.max(sizes.before, sizes.after)} tone="before" />
              <SizeBar label="Sesudah" size={sizes.after} max={Math.max(sizes.before, sizes.after)} tone="after" />
              {saved > 0 && <p className="text-xs font-semibold text-success">Hemat {formatFileSize(saved)}</p>}
            </div>
          )}
        </ToolDone>
      )}
    </ToolFrame>
  );
}
