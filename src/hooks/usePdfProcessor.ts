import { useState, useCallback } from "react";
import { toast } from "sonner";

/** Output of a processing function: the file bytes, the extension to download as and an
 * optional success message that replaces the hook's default one. */
export type ProcessedFile = { data: Uint8Array | Blob; extension: "pdf" | "zip"; message?: string };

interface UsePdfProcessorOptions {
  /** Throw an Error with a user-facing message to report a failure. */
  process: (files: File[]) => Promise<ProcessedFile>;
  minFiles?: number;
  maxFiles?: number;
  maxFileSize?: number;
  successMessage?: string;
  downloadFileName?: string;
  skipFileTypeValidation?: boolean;
}

interface UsePdfProcessorReturn {
  processFiles: (files: File[]) => Promise<void>;
  isLoading: boolean;
  progress: number;
  error: string | null;
}

const MIME_TYPES = { pdf: "application/pdf", zip: "application/zip" } as const;

function downloadFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 100);
}

export const usePdfProcessor = (options: UsePdfProcessorOptions): UsePdfProcessorReturn => {
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const { process, minFiles = 1, maxFiles, maxFileSize, successMessage = "Files processed successfully!", downloadFileName = "processed", skipFileTypeValidation = false } = options;

  const validateFiles = useCallback(
    (files: File[]): boolean => {
      if (files.length < minFiles) {
        toast.error(`Please select at least ${minFiles} file${minFiles > 1 ? "s" : ""}`);
        return false;
      }
      if (maxFiles && files.length > maxFiles) {
        toast.error(`Maximum ${maxFiles} files allowed`);
        return false;
      }
      if (maxFileSize && files.some((file) => file.size > maxFileSize)) {
        toast.error(`Maximum file size is ${maxFileSize / 1024 / 1024} MB per file`);
        return false;
      }
      for (const file of files) {
        if (!skipFileTypeValidation && file.type !== "application/pdf") {
          toast.error(`File "${file.name}" is not a valid PDF`);
          return false;
        }
        if (file.size === 0) {
          toast.error(`File "${file.name}" is empty`);
          return false;
        }
        if (file.size > 50 * 1024 * 1024) {
          toast.error(`File "${file.name}" is too large. Maximum 50MB per file.`);
          return false;
        }
      }
      return true;
    },
    [minFiles, maxFiles, maxFileSize, skipFileTypeValidation],
  );

  const processFiles = useCallback(
    async (files: File[]) => {
      if (!validateFiles(files)) return;

      setIsLoading(true);
      setProgress(0);
      setError(null);

      // Processing reports no real progress, so ease towards 90% until the work is done.
      const progressInterval = setInterval(() => {
        setProgress((prev) => (prev >= 90 ? 90 : prev + Math.random() * 15 + 5));
      }, 300);

      try {
        const result = await process(files);

        const blob = result.data instanceof Blob ? result.data : new Blob([new Uint8Array(result.data)], { type: MIME_TYPES[result.extension] });
        if (blob.size === 0) throw new Error("Received empty file");

        setProgress(100);
        const timestamp = new Date().toISOString().slice(0, 19).replace(/[:-]/g, "");
        downloadFile(blob, `${downloadFileName}_${timestamp}.${result.extension}`);
        toast.success(result.message ?? successMessage);
      } catch (err) {
        console.error("Error processing files:", err);
        const message = err instanceof Error ? err.message : "Failed to process files";
        setError(message);
        toast.error(message);
      } finally {
        clearInterval(progressInterval);
        setIsLoading(false);
        setTimeout(() => setProgress(0), 2000);
      }
    },
    [process, validateFiles, successMessage, downloadFileName],
  );

  return { processFiles, isLoading, progress, error };
};
