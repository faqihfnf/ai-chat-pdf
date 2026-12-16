"use client";

import { FilePlus2, UploadCloud } from "lucide-react";
import { useDropzone, type Accept, type FileRejection } from "react-dropzone";
import { toast } from "sonner";
import { formatFileSize } from "@/lib/format-file-size";
import { MAX_COMPRESS_PER_DAY } from "@/lib/upload-limits";
import type { Tool } from "@/lib/tools";
import { cn } from "@/lib/utils";

type Props = {
  tool: Tool;
  heading: string;
  sub: string;
  buttonLabel?: string;
  accept?: Accept;
  multiple?: boolean;
  maxFiles?: number;
  maxSize: number;
  onFiles: (files: File[]) => void;
};

function rejectionMessage(rejections: FileRejection[], maxSize: number, maxFiles?: number) {
  const code = rejections[0]?.errors[0]?.code;
  if (code === "file-too-large") return `File lebih dari ${formatFileSize(maxSize)}. Pilih file yang lebih kecil.`;
  if (code === "too-many-files") return maxFiles === 1 ? "Pilih satu file saja." : `Maksimal ${maxFiles} file sekaligus.`;
  return "Format file ini tidak didukung.";
}

export default function ToolUploadStage({ tool, heading, sub, buttonLabel = "Pilih File PDF", accept = { "application/pdf": [".pdf"] }, multiple = false, maxFiles = 1, maxSize, onFiles }: Props) {
  const { getRootProps, getInputProps, open, isDragActive } = useDropzone({
    accept,
    multiple,
    maxFiles,
    maxSize,
    noClick: true,
    noKeyboard: true,
    onDropAccepted: onFiles,
    onDropRejected: (rejections) => toast.error(rejectionMessage(rejections, maxSize, maxFiles)),
  });

  const strip = tool.needsSignIn
    ? [
        { title: "Perlu masuk", text: "Diproses di server lewat iLovePDF" },
        { title: "Batas harian", text: `Maksimal ${MAX_COMPRESS_PER_DAY} kali per hari` },
        { title: "Dihapus otomatis", text: "File dihapus dari server kami dalam 24 jam" },
      ]
    : [
        { title: "Tanpa login", text: "Langsung pakai, gratis" },
        { title: "Di perangkatmu", text: "Diproses di browser-mu" },
        { title: "Tidak di-upload", text: "File tidak dikirim ke server mana pun" },
      ];

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-7 text-center">
        <div aria-hidden="true" className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl border border-brand-line bg-brand-soft text-brand-ink">
          <tool.icon className="size-5" />
        </div>
        <h1 className="mb-2 text-2xl font-extrabold text-ink sm:text-3xl">{tool.name}</h1>
        <p className="mx-auto max-w-lg text-sm leading-relaxed text-ink-2">{tool.desc}</p>
      </div>

      <div className="rounded-2xl border border-line bg-surface p-3.5 shadow-[0_2px_12px_rgba(24,24,27,0.03)] sm:p-4">
        <div
          {...getRootProps()}
          className={cn("flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors", isDragActive ? "border-brand bg-brand-soft" : "border-line-strong hover:border-brand hover:bg-brand-soft/60")}
        >
          <input {...getInputProps()} aria-label={buttonLabel} />
          <div aria-hidden="true" className="mb-4 flex size-11 items-center justify-center rounded-xl border border-brand-line bg-brand-soft text-brand-ink">
            <UploadCloud className="size-5" />
          </div>
          <p className="mb-1 text-base font-bold text-ink">{isDragActive ? "Lepaskan untuk memilih file" : heading}</p>
          <p className="mb-5 text-xs text-ink-2">{sub}</p>
          <button type="button" onClick={open} className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover">
            <FilePlus2 className="size-4" aria-hidden="true" />
            {buttonLabel}
          </button>
        </div>
      </div>

      <ul className="mt-6 grid grid-cols-1 gap-3 text-center sm:grid-cols-3">
        {strip.map((item) => (
          <li key={item.title} className="rounded-xl border border-line bg-surface/60 p-3">
            <p className="text-xs font-bold text-ink">{item.title}</p>
            <p className="mt-0.5 text-[11px] text-ink-3">{item.text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
