"use client";

import { useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader } from "lucide-react";
import { toast } from "sonner";
import { useUploadPdf } from "@/hooks/useUploadPdf";
import { takePendingUpload } from "@/lib/pending-upload";

// Finishes an upload the visitor started on the home page before signing in.
export default function ResumePendingUpload() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { upload, isPending, stage } = useUploadPdf();
  const started = useRef(false);
  const cameFromSignIn = searchParams.get("lanjut") === "1";

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    takePendingUpload().then((file) => {
      if (file) {
        upload(file);
      } else if (cameFromSignIn) {
        // The magic link was opened in another browser, or the file is older than an hour.
        toast.info("File yang tadi kamu pilih tidak ada di browser ini. Pilih ulang file kamu.");
      }
      if (cameFromSignIn) router.replace("/chat");
    });
  }, [cameFromSignIn, router, upload]);

  if (!isPending) return null;

  return (
    <div role="status" className="fixed inset-x-0 top-16 z-30 mx-auto flex w-fit items-center gap-2.5 rounded-xl border border-line bg-surface px-4 py-3 text-sm font-medium text-ink shadow-md">
      <Loader className="size-4 animate-spin text-brand-ink" aria-hidden="true" />
      {stage === "processing" ? "Menyiapkan dokumen untuk dibaca…" : "Mengunggah file yang tadi kamu pilih…"}
    </div>
  );
}
