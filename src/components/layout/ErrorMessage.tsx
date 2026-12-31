"use client";

import { useEffect } from "react";
import { RotateCw } from "lucide-react";
import StatusPage from "@/components/layout/StatusPage";
import { Button } from "@/components/ui/button";

/** Server errors carry a `digest` that matches the entry in the Vercel logs. */
function digestOf(error: unknown) {
  return error instanceof Error && "digest" in error && typeof error.digest === "string" ? error.digest : null;
}

/** Body of app/error.tsx and app/global-error.tsx. */
export default function ErrorMessage({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = digestOf(error);

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusPage
      chip="hlm. 500"
      title="Ada yang tidak beres"
      actions={
        <>
          <Button onClick={() => retry()}>
            <RotateCw aria-hidden="true" />
            Coba lagi
          </Button>
          <Button asChild variant="outline">
            {/* A full page load, not next/link: it also recovers when the layout itself broke. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/">Ke Beranda</a>
          </Button>
        </>
      }
    >
      <p>Halaman ini gagal dimuat. Coba lagi sebentar, dan kalau masih gagal, kembali ke Beranda.</p>
      {digest && (
        <p className="mt-3 text-xs text-ink-3">
          Kode error: <span className="font-mono text-ink-2 select-all">{digest}</span>
        </p>
      )}
    </StatusPage>
  );
}
