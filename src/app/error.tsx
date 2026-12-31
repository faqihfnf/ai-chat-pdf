"use client";

import ErrorMessage from "@/components/layout/ErrorMessage";

// Errors inside a page. The root layout, with the navbar and footer, stays in place.
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <>
      <title>Terjadi kesalahan | Pedeef</title>
      <ErrorMessage error={error} retry={retry} />
    </>
  );
}
