"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { ProcessedFile } from "@/lib/pdf-tools/types";
import { PdfToolError } from "@/lib/pdf-tools/load";

export type ToolStage = "upload" | "workspace" | "processing" | "done";

export type ToolResult = { blob: Blob; fileName: string; summary: string };

const MIME = { pdf: "application/pdf", zip: "application/zip", jpg: "image/jpeg", png: "image/png" } as const;

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Moves a tool through upload, workspace, processing and done. */
export function useToolRun() {
  const [stage, setStage] = useState<ToolStage>("upload");
  const [result, setResult] = useState<ToolResult | null>(null);

  async function run(process: () => Promise<ProcessedFile>, options: { baseName: string; summary: (output: ProcessedFile) => string }) {
    setStage("processing");
    try {
      const output = await process();
      const blob = output.data instanceof Blob ? output.data : new Blob([output.data as BlobPart], { type: MIME[output.extension] });
      const baseName = options.baseName.trim().replace(/\.(pdf|zip|jpe?g|png)$/i, "") || "Pedeef_Hasil";
      setResult({ blob, fileName: `${baseName}.${output.extension}`, summary: output.message ?? options.summary(output) });
      setStage("done");
    } catch (error) {
      console.error(error);
      toast.error(error instanceof PdfToolError ? error.message : "File gagal diproses. Coba lagi.");
      setStage("workspace");
    }
  }

  function reset() {
    setResult(null);
    setStage("upload");
  }

  return { stage, setStage, result, run, reset };
}
