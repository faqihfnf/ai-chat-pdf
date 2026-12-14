import { useState, useCallback } from "react";
import { toast } from "sonner";

/** Output of a local processing function: the file bytes and the extension to download as. */
export type ProcessedFile = { data: Uint8Array | Blob; extension: "pdf" | "zip" };

interface UsePdfProcessorOptions {
  /** Runs in the browser. Throw an Error with a user-facing message to report a failure. */
  process?: (files: File[]) => Promise<ProcessedFile>;
  /** Legacy server route, used when no `process` function is given. */
  apiEndpoint?: string;
  minFiles?: number;
  maxFiles?: number;
  maxFileSize?: number;
  successMessage?: string;
  downloadFileName?: string;
  skipFileTypeValidation?: boolean;
  customFormData?: (files: File[]) => FormData;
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

async function readErrorMessage(response: Response) {
  try {
    const errorData = await response.json();
    return errorData.error || "Failed to process files";
  } catch {
    return "Failed to process files";
  }
}

// Legacy path: post the files to a server route and download its response.
async function processOnServer(apiEndpoint: string, formData: FormData): Promise<ProcessedFile> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60000);
  try {
    const response = await fetch(apiEndpoint, { method: "POST", body: formData, signal: controller.signal });
    if (!response.ok) throw new Error(await readErrorMessage(response));
    const blob = await response.blob();
    return { data: blob, extension: response.headers.get("content-type")?.includes("zip") ? "zip" : "pdf" };
  } finally {
    clearTimeout(timeoutId);
  }
}

export const usePdfProcessor = (options: UsePdfProcessorOptions): UsePdfProcessorReturn => {
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const { process, apiEndpoint, minFiles = 1, maxFiles, maxFileSize, successMessage = "Files processed successfully!", downloadFileName = "processed", skipFileTypeValidation = false, customFormData } = options;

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

      // Neither path reports real progress, so ease towards 90% until the work is done.
      const progressInterval = setInterval(() => {
        setProgress((prev) => (prev >= 90 ? 90 : prev + Math.random() * 15 + 5));
      }, 300);

      try {
        let result: ProcessedFile;
        if (process) {
          result = await process(files);
        } else if (apiEndpoint) {
          const formData = customFormData ? customFormData(files) : new FormData();
          if (!customFormData) files.forEach((file) => formData.append("files", file));
          result = await processOnServer(apiEndpoint, formData);
        } else {
          throw new Error("No processing method configured");
        }

        const blob = result.data instanceof Blob ? result.data : new Blob([new Uint8Array(result.data)], { type: MIME_TYPES[result.extension] });
        if (blob.size === 0) throw new Error("Received empty file");

        setProgress(100);
        const timestamp = new Date().toISOString().slice(0, 19).replace(/[:-]/g, "");
        downloadFile(blob, `${downloadFileName}_${timestamp}.${result.extension}`);
        toast.success(successMessage);
      } catch (err) {
        console.error("Error processing files:", err);
        let message = "Failed to process files";
        if (err instanceof Error) message = err.name === "AbortError" ? "Request timed out. Please try with smaller files." : err.message;
        setError(message);
        toast.error(message);
      } finally {
        clearInterval(progressInterval);
        setIsLoading(false);
        setTimeout(() => setProgress(0), 2000);
      }
    },
    [process, apiEndpoint, validateFiles, successMessage, downloadFileName, customFormData],
  );

  return { processFiles, isLoading, progress, error };
};
